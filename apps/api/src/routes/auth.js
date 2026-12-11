import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { autenticar } from '../middleware/autenticar.js';
import { gerarAccessToken, gerarRefreshToken, hashToken, REFRESH_DIAS } from '../lib/tokens.js';
import { limitesDoPlano, contarUso } from '../lib/planos.js';

const PLATAFORMAS = ['web', 'mobile', 'desktop'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_CUSTO = 10;

// Os 4 chapéus/funções que todo usuário novo recebe (cores do venturi.tokens.json)
const CHAPEUS_PADRAO = [
  ['financeiro', '#2d7a4f'],
  ['operacional', '#3266ad'],
  ['marketing', '#9333ea'],
  ['vendas', '#d85a30'],
];

// Usado quando o e-mail não existe, para o login demorar o mesmo tempo
// e não revelar quais e-mails têm conta.
const HASH_FALSO = bcrypt.hashSync('usuario-que-nao-existe', BCRYPT_CUSTO);

const CAMPOS_USUARIO = 'id, nome, email, nicho, plano, avatar_url, reputacao_pontos, onboarding_ok, created_at';

const URL_RE = /^https?:\/\/\S+$/i;

const texto = (v) => (typeof v === 'string' ? v.trim() : '');
const tem = (obj, campo) => Object.prototype.hasOwnProperty.call(obj, campo);

function validarSenha(senha) {
  if (typeof senha !== 'string' || senha.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
  if (Buffer.byteLength(senha) > 72) return 'A senha pode ter no máximo 72 caracteres.'; // limite do bcrypt
  return null;
}

function lerPlataforma(v) {
  return PLATAFORMAS.includes(v) ? v : 'web';
}

export function rotasAuth({ pool, jwtSecret, limitarTentativas = true }) {
  const router = Router();

  // Limita tentativas de login/cadastro por IP (contra quem tenta adivinhar senhas)
  const limitador = limitarTentativas
    ? rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 20,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { erro: 'Muitas tentativas. Espere alguns minutos e tente de novo.' },
      })
    : (req, res, next) => next();

  async function buscarUsuario(id, db = pool) {
    const [linhas] = await db.query(`SELECT ${CAMPOS_USUARIO} FROM usuarios WHERE id = ?`, [id]);
    return linhas[0] || null;
  }

  async function emitirTokens(usuarioId, plataforma, db = pool) {
    const refreshToken = gerarRefreshToken();
    const expiraEm = new Date(Date.now() + REFRESH_DIAS * 24 * 60 * 60 * 1000);
    await db.query(
      'INSERT INTO refresh_tokens (usuario_id, token_hash, plataforma, expires_at) VALUES (?, ?, ?, ?)',
      [usuarioId, hashToken(refreshToken), plataforma, expiraEm],
    );
    return { accessToken: gerarAccessToken(usuarioId, jwtSecret), refreshToken };
  }

  // POST /auth/cadastro  { nome, email, senha, nicho?, plataforma? }
  router.post('/cadastro', limitador, async (req, res) => {
    const body = req.body || {};
    const nome = texto(body.nome);
    const email = texto(body.email).toLowerCase();
    const nicho = texto(body.nicho) || null;
    const plataforma = lerPlataforma(body.plataforma);

    if (!nome || nome.length > 100) return res.status(400).json({ erro: 'Informe seu nome (até 100 caracteres).' });
    if (!EMAIL_RE.test(email) || email.length > 150) return res.status(400).json({ erro: 'Informe um e-mail válido.' });
    const erroSenha = validarSenha(body.senha);
    if (erroSenha) return res.status(400).json({ erro: erroSenha });
    if (nicho && nicho.length > 80) return res.status(400).json({ erro: 'O nicho pode ter no máximo 80 caracteres.' });

    const [existentes] = await pool.query('SELECT id FROM usuarios WHERE email = ?', [email]);
    if (existentes.length) return res.status(409).json({ erro: 'Já existe uma conta com este e-mail.' });

    const id = crypto.randomUUID();
    const senhaHash = await bcrypt.hash(body.senha, BCRYPT_CUSTO);

    // Usuário + chapéus + token entram juntos: se algo falhar, nada fica pela metade.
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        'INSERT INTO usuarios (id, nome, email, senha_hash, nicho) VALUES (?, ?, ?, ?, ?)',
        [id, nome, email, senhaHash, nicho],
      );
      await conn.query(
        'INSERT INTO chapeus (usuario_id, tipo, cor_hex) VALUES ?',
        [CHAPEUS_PADRAO.map(([tipo, cor]) => [id, tipo, cor])],
      );
      const tokens = await emitirTokens(id, plataforma, conn);
      const usuario = await buscarUsuario(id, conn);
      await conn.commit();
      res.status(201).json({ usuario, ...tokens });
    } catch (err) {
      await conn.rollback();
      // Dois cadastros com o mesmo e-mail ao mesmo tempo: o UNIQUE do banco barra o segundo
      if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'Já existe uma conta com este e-mail.' });
      throw err;
    } finally {
      conn.release();
    }
  });

  // POST /auth/login  { email, senha, plataforma? }
  router.post('/login', limitador, async (req, res) => {
    const body = req.body || {};
    const email = texto(body.email).toLowerCase();
    const senha = typeof body.senha === 'string' ? body.senha : '';
    if (!email || !senha) return res.status(400).json({ erro: 'Informe e-mail e senha.' });

    const [linhas] = await pool.query('SELECT id, senha_hash FROM usuarios WHERE email = ?', [email]);
    const conta = linhas[0];
    const senhaOk = await bcrypt.compare(senha, conta?.senha_hash || HASH_FALSO);
    if (!conta || !conta.senha_hash || !senhaOk) {
      return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
    }

    const tokens = await emitirTokens(conta.id, lerPlataforma(body.plataforma));
    res.json({ usuario: await buscarUsuario(conta.id), ...tokens });
  });

  // POST /auth/refresh  { refreshToken }  → troca por um par novo (o antigo deixa de valer)
  router.post('/refresh', async (req, res) => {
    const token = texto(req.body?.refreshToken);
    const invalido = () => res.status(401).json({ erro: 'Sessão expirada. Entre novamente.', codigo: 'nao_autenticado' });
    if (!token) return invalido();

    const [linhas] = await pool.query(
      'SELECT id, usuario_id, plataforma, expires_at, revogado FROM refresh_tokens WHERE token_hash = ?',
      [hashToken(token)],
    );
    const atual = linhas[0];
    if (!atual || atual.revogado || new Date(atual.expires_at) <= new Date()) return invalido();

    // "AND revogado = 0" garante que o mesmo token não seja trocado duas vezes
    const [resultado] = await pool.query(
      'UPDATE refresh_tokens SET revogado = 1 WHERE id = ? AND revogado = 0',
      [atual.id],
    );
    if (resultado.affectedRows !== 1) return invalido();

    res.json(await emitirTokens(atual.usuario_id, atual.plataforma));
  });

  // POST /auth/logout  { refreshToken }
  router.post('/logout', async (req, res) => {
    const token = texto(req.body?.refreshToken);
    if (token) await pool.query('UPDATE refresh_tokens SET revogado = 1 WHERE token_hash = ?', [hashToken(token)]);
    res.status(204).end();
  });

  // GET /auth/me  (Authorization: Bearer <accessToken>)
  router.get('/me', autenticar(jwtSecret), async (req, res) => {
    const usuario = await buscarUsuario(req.usuarioId);
    if (!usuario) return res.status(404).json({ erro: 'Conta não encontrada.' });
    res.json({ usuario });
  });

  // PATCH /auth/me  { nome?, nicho?, avatar_url? }  → { usuario }
  router.patch('/me', autenticar(jwtSecret), async (req, res) => {
    const body = req.body || {};
    const dados = {};
    if (tem(body, 'nome')) {
      const nome = texto(body.nome);
      if (!nome || nome.length > 100) return res.status(400).json({ erro: 'Informe seu nome (até 100 caracteres).' });
      dados.nome = nome;
    }
    if (tem(body, 'nicho')) {
      const nicho = texto(body.nicho) || null;
      if (nicho && nicho.length > 80) return res.status(400).json({ erro: 'O nicho pode ter no máximo 80 caracteres.' });
      dados.nicho = nicho;
    }
    if (tem(body, 'avatar_url')) {
      const url = texto(body.avatar_url) || null;
      if (url && (url.length > 255 || !URL_RE.test(url))) {
        return res.status(400).json({ erro: 'Link da foto inválido. Use um endereço https:// com até 255 caracteres.' });
      }
      dados.avatar_url = url;
    }
    if (Object.keys(dados).length) await pool.query('UPDATE usuarios SET ? WHERE id = ?', [dados, req.usuarioId]);
    const usuario = await buscarUsuario(req.usuarioId);
    if (!usuario) return res.status(404).json({ erro: 'Conta não encontrada.' });
    res.json({ usuario });
  });

  // Confere a senha atual do usuário logado (para trocar senha e excluir conta)
  async function senhaConfere(usuarioId, senha) {
    const [linhas] = await pool.query('SELECT senha_hash FROM usuarios WHERE id = ?', [usuarioId]);
    const hash = linhas[0]?.senha_hash;
    return typeof senha === 'string' && !!hash && bcrypt.compare(senha, hash);
  }

  // PATCH /auth/me/senha  { senhaAtual, novaSenha, plataforma? }  → { accessToken, refreshToken }
  // Encerra as sessões de todos os aparelhos e devolve um par novo para este.
  router.patch('/me/senha', limitador, autenticar(jwtSecret), async (req, res) => {
    const body = req.body || {};
    if (!(await senhaConfere(req.usuarioId, body.senhaAtual))) {
      return res.status(400).json({ erro: 'A senha atual está incorreta.' });
    }
    const erroSenha = validarSenha(body.novaSenha);
    if (erroSenha) return res.status(400).json({ erro: erroSenha });

    const senhaHash = await bcrypt.hash(body.novaSenha, BCRYPT_CUSTO);
    await pool.query('UPDATE usuarios SET senha_hash = ? WHERE id = ?', [senhaHash, req.usuarioId]);
    await pool.query('UPDATE refresh_tokens SET revogado = 1 WHERE usuario_id = ?', [req.usuarioId]);
    res.json(await emitirTokens(req.usuarioId, lerPlataforma(body.plataforma)));
  });

  // DELETE /auth/me  { senha }  → 204
  // Apaga a conta. O banco apaga junto tudo o que é do usuário (ON DELETE CASCADE).
  router.delete('/me', limitador, autenticar(jwtSecret), async (req, res) => {
    if (!(await senhaConfere(req.usuarioId, req.body?.senha))) {
      return res.status(400).json({ erro: 'Senha incorreta. A conta não foi excluída.' });
    }
    await pool.query('DELETE FROM usuarios WHERE id = ?', [req.usuarioId]);
    res.status(204).end();
  });

  async function resumoPlano(usuarioId) {
    const usuario = await buscarUsuario(usuarioId);
    if (!usuario) return null;
    return {
      plano: usuario.plano,
      limites: limitesDoPlano(usuario.plano),
      uso: await contarUso(pool, usuarioId),
    };
  }

  // GET /auth/me/plano  → { plano, limites, uso }   (null nos limites = ilimitado)
  router.get('/me/plano', autenticar(jwtSecret), async (req, res) => {
    const resumo = await resumoPlano(req.usuarioId);
    if (!resumo) return res.status(404).json({ erro: 'Conta não encontrada.' });
    res.json(resumo);
  });

  // PATCH /auth/me/plano  { plano: 'pro' | 'free' }  → { plano, limites, uso }
  // PAGAMENTO SIMULADO (decidido pela equipe): "Assinar Pro" só troca o plano, sem cobrar nada.
  // Voltar para o Free não apaga nada: o que passou do limite continua, só não dá para criar mais.
  router.patch('/me/plano', autenticar(jwtSecret), async (req, res) => {
    const plano = req.body?.plano;
    if (plano !== 'pro' && plano !== 'free') return res.status(400).json({ erro: 'Plano inválido. Use: free ou pro.' });
    await pool.query('UPDATE usuarios SET plano = ? WHERE id = ?', [plano, req.usuarioId]);
    const resumo = await resumoPlano(req.usuarioId);
    if (!resumo) return res.status(404).json({ erro: 'Conta não encontrada.' });
    res.json(resumo);
  });

  return router;
}
