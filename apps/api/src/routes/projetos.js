import crypto from 'node:crypto';
import { Router } from 'express';
import { autenticar } from '../middleware/autenticar.js';

// Rotas de Projetos, Tarefas e Subtarefas.
// Este arquivo é o MODELO para as outras rotas (custos, propostas, posts...).
//
// Regras que todas seguem:
// 1. Só funciona com login (autenticar).
// 2. Cada usuário só mexe no que é dele (sempre filtra por usuario_id).
// 3. Item de outra pessoa = 404 "não encontrado".
// 4. A API gera o id.
// 5. A API confere os dados antes de salvar (erro 400 em português).
// 6. Respostas: { projeto } / { projetos: [...] } / { erro: "..." }.

const STATUS_PROJETO = ['ativo', 'pausado', 'concluido', 'arquivado'];
const STATUS_TAREFA = ['a_fazer', 'em_andamento', 'concluido'];
const PRIORIDADES = ['baixa', 'media', 'alta', 'urgente'];
const COR_RE = /^#[0-9a-fA-F]{6}$/;
const DATA_RE = /^\d{4}-\d{2}-\d{2}$/; // AAAA-MM-DD

const texto = (v) => (typeof v === 'string' ? v.trim() : '');
const tem = (obj, campo) => Object.prototype.hasOwnProperty.call(obj, campo);

// Erro de validação: vira resposta 400 com a mensagem.
class ErroValidacao extends Error {}
const falhar = (mensagem) => { throw new ErroValidacao(mensagem); };

// Lê e confere os campos de um projeto.
// parcial = true no PATCH (só valida o que veio no corpo).
async function lerProjeto(body, { parcial, db, usuarioId }) {
  const dados = {};

  if (!parcial || tem(body, 'titulo')) {
    const titulo = texto(body.titulo);
    if (!titulo || titulo.length > 120) falhar('Informe o título do projeto (até 120 caracteres).');
    dados.titulo = titulo;
  }
  if (tem(body, 'descricao')) {
    dados.descricao = texto(body.descricao) || null;
  }
  if (tem(body, 'status')) {
    if (!STATUS_PROJETO.includes(body.status)) falhar(`Status inválido. Use: ${STATUS_PROJETO.join(', ')}.`);
    dados.status = body.status;
  }
  if (tem(body, 'prazo')) {
    if (body.prazo !== null && !DATA_RE.test(body.prazo)) falhar('Prazo inválido. Use o formato AAAA-MM-DD.');
    dados.prazo = body.prazo;
  }
  if (tem(body, 'cor_hex')) {
    if (body.cor_hex !== null && !COR_RE.test(body.cor_hex)) falhar('Cor inválida. Use o formato #RRGGBB.');
    dados.cor_hex = body.cor_hex;
  }
  if (tem(body, 'chapeu_id')) {
    if (body.chapeu_id !== null) {
      // O chapéu precisa ser do próprio usuário
      const [chapeus] = await db.query('SELECT id FROM chapeus WHERE id = ? AND usuario_id = ?', [body.chapeu_id, usuarioId]);
      if (!chapeus.length) falhar('Chapéu não encontrado.');
    }
    dados.chapeu_id = body.chapeu_id;
  }
  return dados;
}

// Lê e confere os campos de uma tarefa.
function lerTarefa(body, { parcial }) {
  const dados = {};

  if (!parcial || tem(body, 'titulo')) {
    const titulo = texto(body.titulo);
    if (!titulo || titulo.length > 200) falhar('Informe o título da tarefa (até 200 caracteres).');
    dados.titulo = titulo;
  }
  if (tem(body, 'descricao')) {
    dados.descricao = texto(body.descricao) || null;
  }
  if (tem(body, 'status')) {
    if (!STATUS_TAREFA.includes(body.status)) falhar(`Status inválido. Use: ${STATUS_TAREFA.join(', ')}.`);
    dados.status = body.status;
  }
  if (tem(body, 'prioridade')) {
    if (!PRIORIDADES.includes(body.prioridade)) falhar(`Prioridade inválida. Use: ${PRIORIDADES.join(', ')}.`);
    dados.prioridade = body.prioridade;
  }
  if (tem(body, 'prazo')) {
    if (body.prazo !== null && Number.isNaN(Date.parse(body.prazo))) falhar('Prazo inválido. Use o formato AAAA-MM-DD ou AAAA-MM-DD HH:MM.');
    dados.prazo = body.prazo;
  }
  if (tem(body, 'ordem')) {
    if (!Number.isInteger(body.ordem) || body.ordem < 0) falhar('A ordem precisa ser um número inteiro (0 ou mais).');
    dados.ordem = body.ordem;
  }
  return dados;
}

// Lê e confere os campos de uma subtarefa.
function lerSubtarefa(body, { parcial }) {
  const dados = {};

  if (!parcial || tem(body, 'titulo')) {
    const titulo = texto(body.titulo);
    if (!titulo || titulo.length > 200) falhar('Informe o título da subtarefa (até 200 caracteres).');
    dados.titulo = titulo;
  }
  if (tem(body, 'concluida')) {
    if (typeof body.concluida !== 'boolean') falhar('"concluida" precisa ser true ou false.');
    dados.concluida = body.concluida ? 1 : 0;
  }
  if (tem(body, 'ordem')) {
    if (!Number.isInteger(body.ordem) || body.ordem < 0) falhar('A ordem precisa ser um número inteiro (0 ou mais).');
    dados.ordem = body.ordem;
  }
  return dados;
}

export function rotasProjetos({ pool, jwtSecret }) {
  const router = Router();
  const auth = autenticar(jwtSecret); // regra 1: toda rota daqui exige login

  // Busca um projeto SÓ se for do usuário logado (regra 2 e 3)
  async function buscarProjeto(id, usuarioId) {
    const [linhas] = await pool.query('SELECT * FROM projetos WHERE id = ? AND usuario_id = ?', [id, usuarioId]);
    return linhas[0] || null;
  }

  // A tabela tarefas não tem usuario_id: o dono vem do projeto (JOIN)
  async function buscarTarefa(id, usuarioId) {
    const [linhas] = await pool.query(
      `SELECT t.* FROM tarefas t
         JOIN projetos p ON p.id = t.projeto_id
        WHERE t.id = ? AND p.usuario_id = ?`,
      [id, usuarioId],
    );
    return linhas[0] || null;
  }

  async function buscarSubtarefa(id, usuarioId) {
    const [linhas] = await pool.query(
      `SELECT s.* FROM subtarefas s
         JOIN tarefas t  ON t.id = s.tarefa_id
         JOIN projetos p ON p.id = t.projeto_id
        WHERE s.id = ? AND p.usuario_id = ?`,
      [id, usuarioId],
    );
    return linhas[0] || null;
  }

  const naoEncontrado = (res, oque) => res.status(404).json({ erro: `${oque} não encontrado.` });

  // ---------------------------------------------------------------
  // PROJETOS
  // ---------------------------------------------------------------

  // GET /projetos  → { projetos: [...] }   (?status=ativo para filtrar)
  router.get('/projetos', auth, async (req, res) => {
    const params = [req.usuarioId];
    let filtro = '';
    if (req.query.status) {
      if (!STATUS_PROJETO.includes(req.query.status)) falhar(`Status inválido. Use: ${STATUS_PROJETO.join(', ')}.`);
      filtro = ' AND status = ?';
      params.push(req.query.status);
    }
    const [projetos] = await pool.query(
      `SELECT * FROM projetos WHERE usuario_id = ?${filtro} ORDER BY created_at DESC`,
      params,
    );
    res.json({ projetos });
  });

  // POST /projetos  { titulo, descricao?, status?, prazo?, cor_hex?, chapeu_id? }  → 201 { projeto }
  router.post('/projetos', auth, async (req, res) => {
    const dados = await lerProjeto(req.body || {}, { parcial: false, db: pool, usuarioId: req.usuarioId });
    const id = crypto.randomUUID(); // regra 4: a API gera o id
    await pool.query('INSERT INTO projetos SET ?', [{ ...dados, id, usuario_id: req.usuarioId }]);
    res.status(201).json({ projeto: await buscarProjeto(id, req.usuarioId) });
  });

  // GET /projetos/:id  → { projeto }
  router.get('/projetos/:id', auth, async (req, res) => {
    const projeto = await buscarProjeto(req.params.id, req.usuarioId);
    if (!projeto) return naoEncontrado(res, 'Projeto');
    res.json({ projeto });
  });

  // PATCH /projetos/:id  { qualquer campo do POST }  → { projeto }
  router.patch('/projetos/:id', auth, async (req, res) => {
    if (!(await buscarProjeto(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Projeto');
    const dados = await lerProjeto(req.body || {}, { parcial: true, db: pool, usuarioId: req.usuarioId });
    if (Object.keys(dados).length) {
      await pool.query('UPDATE projetos SET ? WHERE id = ? AND usuario_id = ?', [dados, req.params.id, req.usuarioId]);
    }
    res.json({ projeto: await buscarProjeto(req.params.id, req.usuarioId) });
  });

  // DELETE /projetos/:id  → 204  (apaga junto as tarefas, pelo ON DELETE CASCADE do banco)
  router.delete('/projetos/:id', auth, async (req, res) => {
    const [r] = await pool.query('DELETE FROM projetos WHERE id = ? AND usuario_id = ?', [req.params.id, req.usuarioId]);
    if (!r.affectedRows) return naoEncontrado(res, 'Projeto');
    res.status(204).end();
  });

  // ---------------------------------------------------------------
  // TAREFAS
  // ---------------------------------------------------------------

  // GET /projetos/:id/tarefas  → { tarefas: [...] }  (já na ordem do kanban)
  router.get('/projetos/:id/tarefas', auth, async (req, res) => {
    if (!(await buscarProjeto(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Projeto');
    const [tarefas] = await pool.query(
      'SELECT * FROM tarefas WHERE projeto_id = ? ORDER BY status, ordem, created_at',
      [req.params.id],
    );
    res.json({ tarefas });
  });

  // POST /projetos/:id/tarefas  { titulo, descricao?, status?, prioridade?, prazo?, ordem? }  → 201 { tarefa }
  router.post('/projetos/:id/tarefas', auth, async (req, res) => {
    if (!(await buscarProjeto(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Projeto');
    const dados = lerTarefa(req.body || {}, { parcial: false });
    const id = crypto.randomUUID();
    await pool.query('INSERT INTO tarefas SET ?', [{ ...dados, id, projeto_id: req.params.id }]);
    res.status(201).json({ tarefa: await buscarTarefa(id, req.usuarioId) });
  });

  // PATCH /tarefas/:id  { titulo?, descricao?, status?, prioridade?, prazo?, ordem? }  → { tarefa }
  // Arrastar no kanban = PATCH com { status, ordem }
  router.patch('/tarefas/:id', auth, async (req, res) => {
    if (!(await buscarTarefa(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Tarefa');
    const dados = lerTarefa(req.body || {}, { parcial: true });
    if (Object.keys(dados).length) {
      await pool.query('UPDATE tarefas SET ? WHERE id = ?', [dados, req.params.id]);
    }
    res.json({ tarefa: await buscarTarefa(req.params.id, req.usuarioId) });
  });

  // DELETE /tarefas/:id  → 204
  router.delete('/tarefas/:id', auth, async (req, res) => {
    if (!(await buscarTarefa(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Tarefa');
    await pool.query('DELETE FROM tarefas WHERE id = ?', [req.params.id]);
    res.status(204).end();
  });

  // ---------------------------------------------------------------
  // SUBTAREFAS
  // ---------------------------------------------------------------

  // GET /tarefas/:id/subtarefas  → { subtarefas: [...] }
  router.get('/tarefas/:id/subtarefas', auth, async (req, res) => {
    if (!(await buscarTarefa(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Tarefa');
    const [subtarefas] = await pool.query('SELECT * FROM subtarefas WHERE tarefa_id = ? ORDER BY ordem, id', [req.params.id]);
    res.json({ subtarefas });
  });

  // POST /tarefas/:id/subtarefas  { titulo, ordem? }  → 201 { subtarefa }
  router.post('/tarefas/:id/subtarefas', auth, async (req, res) => {
    if (!(await buscarTarefa(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Tarefa');
    const dados = lerSubtarefa(req.body || {}, { parcial: false });
    // subtarefas usa AUTO_INCREMENT: o banco gera o id
    const [r] = await pool.query('INSERT INTO subtarefas SET ?', [{ ...dados, tarefa_id: req.params.id }]);
    res.status(201).json({ subtarefa: await buscarSubtarefa(r.insertId, req.usuarioId) });
  });

  // PATCH /subtarefas/:id  { titulo?, concluida?, ordem? }  → { subtarefa }
  router.patch('/subtarefas/:id', auth, async (req, res) => {
    if (!(await buscarSubtarefa(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Subtarefa');
    const dados = lerSubtarefa(req.body || {}, { parcial: true });
    if (Object.keys(dados).length) {
      await pool.query('UPDATE subtarefas SET ? WHERE id = ?', [dados, req.params.id]);
    }
    res.json({ subtarefa: await buscarSubtarefa(req.params.id, req.usuarioId) });
  });

  // DELETE /subtarefas/:id  → 204
  router.delete('/subtarefas/:id', auth, async (req, res) => {
    if (!(await buscarSubtarefa(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Subtarefa');
    await pool.query('DELETE FROM subtarefas WHERE id = ?', [req.params.id]);
    res.status(204).end();
  });

  // Erros de validação viram 400 com a mensagem (regra 5)
  // eslint-disable-next-line no-unused-vars
  router.use((err, req, res, next) => {
    if (err instanceof ErroValidacao) return res.status(400).json({ erro: err.message });
    next(err);
  });

  return router;
}
