import crypto from 'node:crypto';
import { Router } from 'express';
import { autenticar } from '../middleware/autenticar.js';
import {
  totalProposta, taxaConversao, podeMudarStatus, statusFinal, STATUS_PROPOSTA, TRANSICOES,
} from '../lib/precificacao.js';
import {
  texto, tem, falhar, lerDinheiro, lerNumero, intervaloDoMes, comNumeros, tratarErroValidacao,
} from '../lib/validacao.js';
import { verificarLimite, limitesDoPlano, ErroLimite } from '../lib/planos.js';

// Rotas de Propostas e do Funil (com login).
// As rotas SEM login (o cliente abrindo o link) ficam em publico.js.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_ITENS = 50;
const DECIMAIS_PROPOSTA = ['valor_total'];
const DECIMAIS_ITEM = ['quantidade', 'valor_unitario', 'valor_total'];

// Validade calculada pelo MySQL, no mesmo formato e fuso das outras datas ("2026-12-26 14:14:38").
// Também usado em publico.js.
export const SQL_VALIDADE = `DATE_FORMAT(DATE_ADD(p.enviada_em, INTERVAL p.validade_dias DAY), '%Y-%m-%d %H:%i:%s') AS valida_ate,
  (p.status IN ('enviada', 'visualizada') AND NOW() > DATE_ADD(p.enviada_em, INTERVAL p.validade_dias DAY)) AS vencida`;

// Token do link público: 16 bytes aleatórios = 32 caracteres hexadecimais (CHAR(32) no banco)
export const gerarTokenPublico = () => crypto.randomBytes(16).toString('hex');

function lerItens(lista) {
  if (!Array.isArray(lista)) falhar('"itens" precisa ser uma lista.');
  if (lista.length > MAX_ITENS) falhar(`A proposta pode ter no máximo ${MAX_ITENS} itens.`);
  return lista.map((item, i) => {
    const n = i + 1;
    const it = item || {};
    const descricao = texto(it.descricao);
    if (!descricao || descricao.length > 255) falhar(`Item ${n}: informe a descrição (até 255 caracteres).`);
    const quantidade = tem(it, 'quantidade') ? lerDinheiro(it.quantidade, `a quantidade do item ${n}`, { max: 999999.99 }) : 1;
    const valorUnitario = lerDinheiro(it.valor_unitario, `o valor unitário do item ${n}`, { aceitaZero: true });
    return { descricao, quantidade, valor_unitario: valorUnitario };
  });
}

function lerProposta(body, { parcial }) {
  const dados = {};
  if (!parcial || tem(body, 'cliente_nome')) {
    const nome = texto(body.cliente_nome);
    if (!nome || nome.length > 120) falhar('Informe o nome do cliente (até 120 caracteres).');
    dados.cliente_nome = nome;
  }
  if (tem(body, 'cliente_email')) {
    const email = texto(body.cliente_email).toLowerCase();
    if (email && (!EMAIL_RE.test(email) || email.length > 150)) falhar('E-mail do cliente inválido.');
    dados.cliente_email = email || null;
  }
  if (!parcial || tem(body, 'titulo')) {
    const titulo = texto(body.titulo);
    if (!titulo || titulo.length > 200) falhar('Informe o título da proposta (até 200 caracteres).');
    dados.titulo = titulo;
  }
  if (tem(body, 'texto_intro')) {
    const intro = texto(body.texto_intro);
    if (intro.length > 5000) falhar('O texto de apresentação pode ter no máximo 5000 caracteres.');
    dados.texto_intro = intro || null;
  }
  if (tem(body, 'validade_dias')) {
    dados.validade_dias = lerNumero(body.validade_dias, 'a validade (dias)', { min: 1, max: 365, inteiro: true });
  }
  const itens = tem(body, 'itens') ? lerItens(body.itens) : (parcial ? undefined : []);
  return { dados, itens };
}

export function rotasPropostas({ pool, jwtSecret }) {
  const router = Router();
  const auth = autenticar(jwtSecret);
  const naoEncontrada = (res) => res.status(404).json({ erro: 'Proposta não encontrada.' });

  // Proposta completa (com itens) SÓ se for do usuário logado
  async function buscarProposta(id, usuarioId, db = pool) {
    const [linhas] = await db.query(`SELECT p.*, ${SQL_VALIDADE} FROM propostas p WHERE p.id = ? AND p.usuario_id = ?`, [id, usuarioId]);
    if (!linhas[0]) return null;
    const [itens] = await db.query(
      'SELECT id, descricao, quantidade, valor_unitario, valor_total, ordem FROM itens_proposta WHERE proposta_id = ? ORDER BY ordem, id',
      [id],
    );
    const p = comNumeros(linhas[0], DECIMAIS_PROPOSTA);
    delete p.usuario_id;
    return {
      ...p,
      vencida: Boolean(p.vencida),
      proximos_status: TRANSICOES[p.status].filter((s) => s !== 'visualizada'),
      itens: itens.map((it) => comNumeros(it, DECIMAIS_ITEM)),
    };
  }

  // Grava os itens (apagando os antigos) e o total. Chamar dentro de uma transação.
  async function salvarItens(conn, propostaId, itens) {
    const { itens: comTotal, valor_total: valorTotal } = totalProposta(itens);
    await conn.query('DELETE FROM itens_proposta WHERE proposta_id = ?', [propostaId]);
    if (comTotal.length) {
      await conn.query(
        'INSERT INTO itens_proposta (proposta_id, descricao, quantidade, valor_unitario, valor_total, ordem) VALUES ?',
        [comTotal.map((it, i) => [propostaId, it.descricao, it.quantidade, it.valor_unitario, it.valor_total, i])],
      );
    }
    await conn.query('UPDATE propostas SET valor_total = ? WHERE id = ?', [valorTotal, propostaId]);
  }

  async function emTransacao(fn) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const resultado = await fn(conn);
      await conn.commit();
      return resultado;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  // Filtros comuns da lista e do funil: ?mes=AAAA-MM  ?cliente=texto
  function filtros(query) {
    let sql = '';
    const params = [];
    if (query.mes) {
      const [inicio, fim] = intervaloDoMes(String(query.mes));
      sql += ' AND created_at >= ? AND created_at < ?';
      params.push(inicio, fim);
    }
    if (query.cliente) {
      sql += ' AND cliente_nome LIKE ?';
      params.push(`%${String(query.cliente).replace(/[\\%_]/g, '\\$&')}%`);
    }
    return { sql, params };
  }

  // GET /propostas  (?status= ?mes=AAAA-MM ?cliente=)  → { propostas: [...] }  (sem itens, lista leve)
  router.get('/propostas', auth, async (req, res) => {
    const f = filtros(req.query);
    const params = [req.usuarioId, ...f.params];
    let sql = f.sql;
    if (req.query.status) {
      if (!STATUS_PROPOSTA.includes(req.query.status)) falhar(`Status inválido. Use: ${STATUS_PROPOSTA.join(', ')}.`);
      sql += ' AND status = ?';
      params.push(req.query.status);
    }
    const [linhas] = await pool.query(
      `SELECT id, cliente_nome, cliente_email, titulo, valor_total, status, token_publico, validade_dias,
              created_at, updated_at, enviada_em, visualizada_em, aceita_em, recusada_em
         FROM propostas WHERE usuario_id = ?${sql}
        ORDER BY created_at DESC`,
      params,
    );
    res.json({ propostas: linhas.map((p) => comNumeros(p, DECIMAIS_PROPOSTA)) });
  });

  // GET /propostas/funil  (?mes= ?cliente=)  → { colunas: { rascunho: { quantidade, valor }, ... }, taxa_conversao }
  // Precisa vir ANTES de /propostas/:id, senão o Express acha que "funil" é um id.
  // O funil (taxa de conversão e valor por coluna) é do plano Pro: no Free a API responde 403 limite_plano.
  router.get('/propostas/funil', auth, async (req, res) => {
    const [[usuario]] = await pool.query('SELECT plano FROM usuarios WHERE id = ?', [req.usuarioId]);
    if (!limitesDoPlano(usuario?.plano).funil) {
      throw new ErroLimite('O funil com a taxa de conversão é do plano Pro. Assine o Pro para ver.');
    }
    const f = filtros(req.query);
    const [linhas] = await pool.query(
      `SELECT status, COUNT(*) AS quantidade, COALESCE(SUM(valor_total), 0) AS valor
         FROM propostas WHERE usuario_id = ?${f.sql}
        GROUP BY status`,
      [req.usuarioId, ...f.params],
    );
    const colunas = Object.fromEntries(STATUS_PROPOSTA.map((s) => [s, { quantidade: 0, valor: 0 }]));
    for (const l of linhas) colunas[l.status] = { quantidade: Number(l.quantidade), valor: Number(l.valor) };
    res.json({ colunas, taxa_conversao: taxaConversao(colunas.aceita.quantidade, colunas.recusada.quantidade) });
  });

  // POST /propostas  { cliente_nome, cliente_email?, titulo, texto_intro?, validade_dias?, itens?: [...] }  → 201 { proposta }
  // No plano Free são 5 propostas por mês (lib/planos.js): passou disso, 403 limite_plano.
  router.post('/propostas', auth, async (req, res) => {
    const { dados, itens } = lerProposta(req.body || {}, { parcial: false });
    await verificarLimite(pool, req.usuarioId, 'proposta');
    const id = crypto.randomUUID();
    const proposta = await emTransacao(async (conn) => {
      await conn.query('INSERT INTO propostas SET ?', [{
        ...dados, id, usuario_id: req.usuarioId, status: 'rascunho', token_publico: gerarTokenPublico(),
      }]);
      await salvarItens(conn, id, itens);
      return buscarProposta(id, req.usuarioId, conn);
    });
    res.status(201).json({ proposta });
  });

  // GET /propostas/:id  → { proposta }  (com itens)
  router.get('/propostas/:id', auth, async (req, res) => {
    const proposta = await buscarProposta(req.params.id, req.usuarioId);
    if (!proposta) return naoEncontrada(res);
    res.json({ proposta });
  });

  // PATCH /propostas/:id  { campos do POST }  → { proposta }
  // Se vier "itens", a lista inteira é trocada. Proposta aceita/recusada não pode mais ser editada.
  router.patch('/propostas/:id', auth, async (req, res) => {
    const atual = await buscarProposta(req.params.id, req.usuarioId);
    if (!atual) return naoEncontrada(res);
    if (statusFinal(atual.status)) falhar(`Esta proposta já foi ${atual.status} e não pode mais ser editada.`, 409);
    const { dados, itens } = lerProposta(req.body || {}, { parcial: true });

    const proposta = await emTransacao(async (conn) => {
      // "AND status = ?" garante que o cliente não aceitou enquanto a gente editava
      if (Object.keys(dados).length) {
        const [r] = await conn.query(
          'UPDATE propostas SET ? WHERE id = ? AND usuario_id = ? AND status = ?',
          [dados, req.params.id, req.usuarioId, atual.status],
        );
        if (!r.affectedRows) falhar('A proposta mudou de status enquanto você editava. Recarregue a página.', 409);
      }
      if (itens) await salvarItens(conn, req.params.id, itens);
      return buscarProposta(req.params.id, req.usuarioId, conn);
    });
    res.json({ proposta });
  });

  // PATCH /propostas/:id/status  { status }  → { proposta }
  // Transições: ver TRANSICOES em lib/precificacao.js. "visualizada" só a página pública marca.
  router.patch('/propostas/:id/status', auth, async (req, res) => {
    const novo = req.body?.status;
    if (!STATUS_PROPOSTA.includes(novo)) falhar(`Status inválido. Use: ${STATUS_PROPOSTA.join(', ')}.`);
    if (novo === 'visualizada') falhar('"Visualizada" é marcada sozinha quando o cliente abre o link.');

    const atual = await buscarProposta(req.params.id, req.usuarioId);
    if (!atual) return naoEncontrada(res);
    if (atual.status === novo) return res.json({ proposta: atual });
    if (!podeMudarStatus(atual.status, novo)) falhar(`Não dá para mudar de "${atual.status}" para "${novo}".`, 409);
    if (novo === 'enviada' && !atual.itens.length) falhar('Adicione pelo menos um item antes de enviar a proposta.');

    // As datas usam NOW() do MySQL, no mesmo fuso de visualizada_em (o servidor da API pode estar em outro fuso)
    const datas = {
      enviada: ', enviada_em = NOW()',
      aceita: ', aceita_em = NOW()',
      recusada: ', recusada_em = NOW()',
      rascunho: ', enviada_em = NULL, visualizada_em = NULL',
    };
    const [r] = await pool.query(
      `UPDATE propostas SET status = ?${datas[novo]} WHERE id = ? AND usuario_id = ? AND status = ?`,
      [novo, req.params.id, req.usuarioId, atual.status],
    );
    if (!r.affectedRows) falhar('A proposta mudou de status agora há pouco. Recarregue a página.', 409);
    res.json({ proposta: await buscarProposta(req.params.id, req.usuarioId) });
  });

  // POST /propostas/:id/novo-link  → { proposta }  (gera outro token; o link antigo para de funcionar)
  router.post('/propostas/:id/novo-link', auth, async (req, res) => {
    const [r] = await pool.query(
      'UPDATE propostas SET token_publico = ? WHERE id = ? AND usuario_id = ?',
      [gerarTokenPublico(), req.params.id, req.usuarioId],
    );
    if (!r.affectedRows) return naoEncontrada(res);
    res.json({ proposta: await buscarProposta(req.params.id, req.usuarioId) });
  });

  // DELETE /propostas/:id  → 204  (só rascunho; os itens vão junto pelo ON DELETE CASCADE)
  router.delete('/propostas/:id', auth, async (req, res) => {
    const atual = await buscarProposta(req.params.id, req.usuarioId);
    if (!atual) return naoEncontrada(res);
    if (atual.status !== 'rascunho') falhar('Só dá para excluir proposta em rascunho.', 409);
    await pool.query("DELETE FROM propostas WHERE id = ? AND usuario_id = ? AND status = 'rascunho'", [req.params.id, req.usuarioId]);
    res.status(204).end();
  });

  router.use(tratarErroValidacao);
  return router;
}
