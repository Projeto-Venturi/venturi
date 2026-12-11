import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validaAte } from '../lib/precificacao.js';
import { limitesDoPlano } from '../lib/planos.js';
import { texto, falhar, comNumeros, tratarErroValidacao } from '../lib/validacao.js';

// Rotas SEM login: o cliente abre o link da proposta, vê, aceita ou recusa.
// Montadas em /publico no app.js.
//
// Segurança:
// - a proposta é achada pelo token (32 hexadecimais aleatórios), nunca pelo id;
// - a resposta NÃO tem id, usuario_id, e-mail de quem enviou nem o token;
// - rascunho não aparece (404), igual a um token que não existe;
// - limite de requisições por IP.

const TOKEN_RE = /^[0-9a-f]{32}$/;
const DECIMAIS_ITEM = ['quantidade', 'valor_unitario', 'valor_total'];

export function rotasPublico({ pool, limitarTentativas = true }) {
  const router = Router();

  const limitador = limitarTentativas
    ? rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 60,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { erro: 'Muitas tentativas. Espere alguns minutos e tente de novo.' },
      })
    : (req, res, next) => next();

  router.use(limitador);
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store'); // o status muda (aceita/recusada): não guardar em cache
    next();
  });

  const naoEncontrada = (res) => res.status(404).json({ erro: 'Proposta não encontrada. Confira o link com quem te enviou.' });

  // Busca pelo token. Rascunho conta como "não existe".
  async function buscarPorToken(token) {
    if (!TOKEN_RE.test(token)) return null;
    const [linhas] = await pool.query(
      `SELECT p.*, u.nome AS profissional_nome, u.plano AS profissional_plano
         FROM propostas p JOIN usuarios u ON u.id = p.usuario_id
        WHERE p.token_publico = ? AND p.status <> 'rascunho'`,
      [token],
    );
    return linhas[0] || null;
  }

  // Só o que o cliente pode ver
  async function versaoPublica(p) {
    const [itens] = await pool.query(
      'SELECT descricao, quantidade, valor_unitario, valor_total FROM itens_proposta WHERE proposta_id = ? ORDER BY ordem, id',
      [p.id],
    );
    const limite = validaAte(p.enviada_em, p.validade_dias);
    return {
      titulo: p.titulo,
      texto_intro: p.texto_intro,
      cliente_nome: p.cliente_nome,
      profissional: { nome: p.profissional_nome },
      // campo por campo, para nunca mandar ao cliente algo que não deveria
      itens: itens.map((it) => comNumeros({
        descricao: it.descricao, quantidade: it.quantidade, valor_unitario: it.valor_unitario, valor_total: it.valor_total,
      }, DECIMAIS_ITEM)),
      valor_total: Number(p.valor_total),
      status: p.status,
      created_at: p.created_at,
      enviada_em: p.enviada_em,
      validade_dias: p.validade_dias,
      valida_ate: limite,
      vencida: estaVencida(p, limite),
      aceita_em: p.aceita_em,
      recusada_em: p.recusada_em,
      // Plano Free: o PDF sai com "feito com Venturi". No Pro, sem marca.
      marca_venturi: !limitesDoPlano(p.profissional_plano).pdfSemMarca,
    };
  }

  const estaVencida = (p, limite) => ['enviada', 'visualizada'].includes(p.status) && limite !== null && limite < new Date();

  // GET /publico/propostas/:token  → { proposta }
  // Na primeira vez que o cliente abre, "enviada" vira "visualizada".
  router.get('/propostas/:token', async (req, res) => {
    let p = await buscarPorToken(req.params.token);
    if (!p) return naoEncontrada(res);
    if (p.status === 'enviada') {
      await pool.query(
        "UPDATE propostas SET status = 'visualizada', visualizada_em = NOW() WHERE id = ? AND status = 'enviada'",
        [p.id],
      );
      p = await buscarPorToken(req.params.token);
    }
    res.json({ proposta: await versaoPublica(p) });
  });

  // Aceitar e recusar têm as mesmas regras: só de enviada/visualizada e dentro da validade
  async function decidir(req, res, decisao) {
    const p = await buscarPorToken(req.params.token);
    if (!p) return naoEncontrada(res);
    if (!['enviada', 'visualizada'].includes(p.status)) falhar(`Esta proposta já foi ${p.status}.`, 409);
    const limite = validaAte(p.enviada_em, p.validade_dias);
    if (estaVencida(p, limite)) {
      falhar(`Esta proposta venceu em ${limite.toLocaleDateString('pt-BR')}. Peça uma proposta atualizada.`, 409);
    }

    const campos = decisao === 'aceita'
      ? { status: 'aceita', aceita_em: new Date() }
      : { status: 'recusada', recusada_em: new Date(), motivo_recusa: lerMotivo(req.body) };

    // "AND status = ?" evita aceitar e recusar ao mesmo tempo (dois cliques)
    const [r] = await pool.query('UPDATE propostas SET ? WHERE id = ? AND status = ?', [campos, p.id, p.status]);
    if (!r.affectedRows) falhar('Esta proposta acabou de mudar. Recarregue a página.', 409);
    res.json({ proposta: await versaoPublica(await buscarPorToken(req.params.token)) });
  }

  function lerMotivo(body) {
    const motivo = texto(body?.motivo);
    if (motivo.length > 500) falhar('O motivo pode ter no máximo 500 caracteres.');
    return motivo || null;
  }

  // POST /publico/propostas/:token/aceitar  → { proposta }
  router.post('/propostas/:token/aceitar', (req, res) => decidir(req, res, 'aceita'));

  // POST /publico/propostas/:token/recusar  { motivo? }  → { proposta }
  router.post('/propostas/:token/recusar', (req, res) => decidir(req, res, 'recusada'));

  router.use(tratarErroValidacao);
  return router;
}
