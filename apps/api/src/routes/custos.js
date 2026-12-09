import { Router } from 'express';
import { autenticar } from '../middleware/autenticar.js';
import { custoFixoMensal, r2 } from '../lib/precificacao.js';
import {
  texto, tem, falhar, lerDinheiro, lerData, intervaloDoMes, comNumeros, tratarErroValidacao,
} from '../lib/validacao.js';

// Rotas de Custos Fixos e Custos Variáveis (módulo de Precificação).
// Seguem as regras do projetos.js: login obrigatório, cada usuário só vê o que
// é dele (sempre WHERE usuario_id = ?), item de outra pessoa = 404.

const PERIODICIDADES = ['mensal', 'anual', 'unico'];

// Colunas que vão para o front (data formatada como AAAA-MM-DD, sem fuso)
const CAMPOS_FIXO = 'id, descricao, valor, periodicidade, categoria';
const CAMPOS_VARIAVEL = `cv.id, cv.descricao, cv.valor, DATE_FORMAT(cv.data, '%Y-%m-%d') AS data,
  cv.projeto_id, p.titulo AS projeto_titulo`;

// Quanto o custo fixo pesa por mês (anual e único divididos por 12)
const comValorMensal = (c) => {
  const custo = comNumeros(c, ['valor']);
  return { ...custo, valor_mensal: r2(custoFixoMensal([custo])) };
};

function lerCustoFixo(body, { parcial }) {
  const dados = {};
  if (!parcial || tem(body, 'descricao')) {
    const descricao = texto(body.descricao);
    if (!descricao || descricao.length > 120) falhar('Informe a descrição do custo (até 120 caracteres).');
    dados.descricao = descricao;
  }
  if (!parcial || tem(body, 'valor')) dados.valor = lerDinheiro(body.valor, 'o valor');
  if (!parcial || tem(body, 'periodicidade')) {
    if (!PERIODICIDADES.includes(body.periodicidade)) falhar(`Periodicidade inválida. Use: ${PERIODICIDADES.join(', ')}.`);
    dados.periodicidade = body.periodicidade;
  }
  if (tem(body, 'categoria')) {
    const categoria = texto(body.categoria);
    if (categoria.length > 60) falhar('A categoria pode ter no máximo 60 caracteres.');
    dados.categoria = categoria || null;
  }
  return dados;
}

async function lerCustoVariavel(body, { parcial, db, usuarioId }) {
  const dados = {};
  if (!parcial || tem(body, 'descricao')) {
    const descricao = texto(body.descricao);
    if (!descricao || descricao.length > 120) falhar('Informe a descrição do custo (até 120 caracteres).');
    dados.descricao = descricao;
  }
  if (!parcial || tem(body, 'valor')) dados.valor = lerDinheiro(body.valor, 'o valor');
  if (!parcial || tem(body, 'data')) dados.data = lerData(body.data);
  if (tem(body, 'projeto_id')) {
    if (body.projeto_id !== null) {
      // O projeto precisa ser do próprio usuário
      const [projetos] = await db.query('SELECT id FROM projetos WHERE id = ? AND usuario_id = ?', [String(body.projeto_id), usuarioId]);
      if (!projetos.length) falhar('Projeto não encontrado.');
    }
    dados.projeto_id = body.projeto_id;
  }
  return dados;
}

export function rotasCustos({ pool, jwtSecret }) {
  const router = Router();
  const auth = autenticar(jwtSecret);
  const naoEncontrado = (res) => res.status(404).json({ erro: 'Custo não encontrado.' });

  async function buscarFixo(id, usuarioId) {
    const [linhas] = await pool.query(
      `SELECT ${CAMPOS_FIXO} FROM custos_fixos WHERE id = ? AND usuario_id = ? AND ativo = 1`,
      [id, usuarioId],
    );
    return linhas[0] ? comValorMensal(linhas[0]) : null;
  }

  async function buscarVariavel(id, usuarioId) {
    const [linhas] = await pool.query(
      `SELECT ${CAMPOS_VARIAVEL} FROM custos_variaveis cv
         LEFT JOIN projetos p ON p.id = cv.projeto_id
        WHERE cv.id = ? AND cv.usuario_id = ?`,
      [id, usuarioId],
    );
    return linhas[0] ? comNumeros(linhas[0], ['valor']) : null;
  }

  // ---------------------------------------------------------------
  // CUSTOS FIXOS
  // ---------------------------------------------------------------

  // GET /custos-fixos  → { custos: [...], total_mensal }
  router.get('/custos-fixos', auth, async (req, res) => {
    const [linhas] = await pool.query(
      `SELECT ${CAMPOS_FIXO} FROM custos_fixos WHERE usuario_id = ? AND ativo = 1 ORDER BY descricao`,
      [req.usuarioId],
    );
    const custos = linhas.map(comValorMensal);
    res.json({ custos, total_mensal: r2(custoFixoMensal(custos)) });
  });

  // POST /custos-fixos  { descricao, valor, periodicidade, categoria? }  → 201 { custo }
  router.post('/custos-fixos', auth, async (req, res) => {
    const dados = lerCustoFixo(req.body || {}, { parcial: false });
    const [r] = await pool.query('INSERT INTO custos_fixos SET ?', [{ ...dados, usuario_id: req.usuarioId }]);
    res.status(201).json({ custo: await buscarFixo(r.insertId, req.usuarioId) });
  });

  // PATCH /custos-fixos/:id  { qualquer campo do POST }  → { custo }
  router.patch('/custos-fixos/:id', auth, async (req, res) => {
    if (!(await buscarFixo(req.params.id, req.usuarioId))) return naoEncontrado(res);
    const dados = lerCustoFixo(req.body || {}, { parcial: true });
    if (Object.keys(dados).length) {
      await pool.query('UPDATE custos_fixos SET ? WHERE id = ? AND usuario_id = ?', [dados, req.params.id, req.usuarioId]);
    }
    res.json({ custo: await buscarFixo(req.params.id, req.usuarioId) });
  });

  // DELETE /custos-fixos/:id  → 204   (soft delete: só marca ativo = 0)
  router.delete('/custos-fixos/:id', auth, async (req, res) => {
    const [r] = await pool.query(
      'UPDATE custos_fixos SET ativo = 0 WHERE id = ? AND usuario_id = ? AND ativo = 1',
      [req.params.id, req.usuarioId],
    );
    if (!r.affectedRows) return naoEncontrado(res);
    res.status(204).end();
  });

  // ---------------------------------------------------------------
  // CUSTOS VARIÁVEIS
  // ---------------------------------------------------------------

  // GET /custos-variaveis  (?projeto_id=  ?mes=AAAA-MM)  → { custos: [...], total }
  router.get('/custos-variaveis', auth, async (req, res) => {
    const params = [req.usuarioId];
    let filtro = '';
    if (req.query.projeto_id) {
      filtro += ' AND cv.projeto_id = ?';
      params.push(String(req.query.projeto_id));
    }
    if (req.query.mes) {
      const [inicio, fim] = intervaloDoMes(String(req.query.mes));
      filtro += ' AND cv.data >= ? AND cv.data < ?';
      params.push(inicio, fim);
    }
    const [linhas] = await pool.query(
      `SELECT ${CAMPOS_VARIAVEL} FROM custos_variaveis cv
         LEFT JOIN projetos p ON p.id = cv.projeto_id
        WHERE cv.usuario_id = ?${filtro}
        ORDER BY cv.data DESC, cv.id DESC`,
      params,
    );
    const custos = linhas.map((c) => comNumeros(c, ['valor']));
    res.json({ custos, total: r2(custos.reduce((s, c) => s + c.valor, 0)) });
  });

  // POST /custos-variaveis  { descricao, valor, data, projeto_id? }  → 201 { custo }
  router.post('/custos-variaveis', auth, async (req, res) => {
    const dados = await lerCustoVariavel(req.body || {}, { parcial: false, db: pool, usuarioId: req.usuarioId });
    const [r] = await pool.query('INSERT INTO custos_variaveis SET ?', [{ ...dados, usuario_id: req.usuarioId }]);
    res.status(201).json({ custo: await buscarVariavel(r.insertId, req.usuarioId) });
  });

  // PATCH /custos-variaveis/:id  { qualquer campo do POST }  → { custo }
  router.patch('/custos-variaveis/:id', auth, async (req, res) => {
    if (!(await buscarVariavel(req.params.id, req.usuarioId))) return naoEncontrado(res);
    const dados = await lerCustoVariavel(req.body || {}, { parcial: true, db: pool, usuarioId: req.usuarioId });
    if (Object.keys(dados).length) {
      await pool.query('UPDATE custos_variaveis SET ? WHERE id = ? AND usuario_id = ?', [dados, req.params.id, req.usuarioId]);
    }
    res.json({ custo: await buscarVariavel(req.params.id, req.usuarioId) });
  });

  // DELETE /custos-variaveis/:id  → 204   (este apaga de verdade)
  router.delete('/custos-variaveis/:id', auth, async (req, res) => {
    const [r] = await pool.query('DELETE FROM custos_variaveis WHERE id = ? AND usuario_id = ?', [req.params.id, req.usuarioId]);
    if (!r.affectedRows) return naoEncontrado(res);
    res.status(204).end();
  });

  router.use(tratarErroValidacao);
  return router;
}
