import crypto from 'node:crypto';
import { Router } from 'express';
import { autenticar } from '../middleware/autenticar.js';
import { verificarLimite } from '../lib/planos.js';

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
// Status que contam no limite de projetos do plano Free (igual ao lib/planos.js)
const CONTA_NO_LIMITE = ['ativo', 'pausado'];
const STATUS_TAREFA = ['a_fazer', 'em_andamento', 'concluido'];
const PRIORIDADES = ['baixa', 'media', 'alta', 'urgente'];
const COR_RE = /^#[0-9a-fA-F]{6}$/;
// Data (AAAA-MM-DD) e data com hora (AAAA-MM-DD HH:MM ou HH:MM:SS; o "T" no lugar do espaço também vale)
const DATA_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATA_HORA_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/;

// Confere se a data existe de verdade (barra 2026-13-45, 2026-02-31, 25:00...)
function dataExiste(ano, mes, dia, hora = 0, min = 0, seg = 0) {
  const d = new Date(Date.UTC(ano, mes - 1, dia, hora, min, seg));
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia
    && d.getUTCHours() === hora && d.getUTCMinutes() === min && d.getUTCSeconds() === seg;
}

// Prazo do projeto (coluna DATE): devolve "AAAA-MM-DD" ou null se for inválido
function lerData(v) {
  const m = typeof v === 'string' && DATA_RE.exec(v.trim());
  if (!m || !dataExiste(+m[1], +m[2], +m[3])) return null;
  return v.trim();
}

// Prazo da tarefa (coluna DATETIME): devolve "AAAA-MM-DD HH:MM:SS" ou null se for inválido
function lerDataHora(v) {
  const m = typeof v === 'string' && DATA_HORA_RE.exec(v.trim());
  if (!m) return null;
  const [ano, mes, dia, hora = 0, min = 0, seg = 0] = m.slice(1).map((x) => (x === undefined ? undefined : +x));
  if (!dataExiste(ano, mes, dia, hora, min, seg)) return null;
  const p = (n) => String(n).padStart(2, '0');
  return `${ano}-${p(mes)}-${p(dia)} ${p(hora)}:${p(min)}:${p(seg)}`;
}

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
    if (body.prazo === null) dados.prazo = null;
    else dados.prazo = lerData(body.prazo) || falhar('Prazo inválido. Use uma data que exista, no formato AAAA-MM-DD.');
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
    if (body.prazo === null) dados.prazo = null;
    else dados.prazo = lerDataHora(body.prazo) || falhar('Prazo inválido. Use uma data que exista, no formato AAAA-MM-DD ou AAAA-MM-DD HH:MM.');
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

  // O MySQL guarda concluida como 0/1: devolvemos true/false para o front
  const formatarSubtarefa = (s) => (s ? { ...s, concluida: Boolean(s.concluida) } : null);

  async function buscarSubtarefa(id, usuarioId) {
    const [linhas] = await pool.query(
      `SELECT s.* FROM subtarefas s
         JOIN tarefas t  ON t.id = s.tarefa_id
         JOIN projetos p ON p.id = t.projeto_id
        WHERE s.id = ? AND p.usuario_id = ?`,
      [id, usuarioId],
    );
    return formatarSubtarefa(linhas[0]);
  }

  const naoEncontrado = (res, mensagem) => res.status(404).json({ erro: mensagem });

  // ---------------------------------------------------------------
  // PROJETOS
  // ---------------------------------------------------------------

  // GET /projetos  → { projetos: [...] }   (?status=ativo para filtrar)
  // Cada projeto vem também com chapeu_tipo (financeiro, marketing...) e a contagem
  // de tarefas (tarefas_total, tarefas_concluidas), para a listagem mostrar o progresso.
  router.get('/projetos', auth, async (req, res) => {
    const params = [req.usuarioId];
    let filtro = '';
    if (req.query.status) {
      if (!STATUS_PROJETO.includes(req.query.status)) falhar(`Status inválido. Use: ${STATUS_PROJETO.join(', ')}.`);
      filtro = ' AND p.status = ?';
      params.push(req.query.status);
    }
    const [projetos] = await pool.query(
      `SELECT p.*, c.tipo AS chapeu_tipo,
              COUNT(t.id) AS tarefas_total,
              COALESCE(SUM(t.status = 'concluido'), 0) AS tarefas_concluidas
         FROM projetos p
         LEFT JOIN chapeus c ON c.id = p.chapeu_id
         LEFT JOIN tarefas t ON t.projeto_id = p.id
        WHERE p.usuario_id = ?${filtro}
        GROUP BY p.id
        ORDER BY p.created_at DESC`,
      params,
    );
    // O MySQL devolve SUM como texto: convertemos para número
    res.json({
      projetos: projetos.map((p) => ({
        ...p, tarefas_total: Number(p.tarefas_total), tarefas_concluidas: Number(p.tarefas_concluidas),
      })),
    });
  });

  // POST /projetos  { titulo, descricao?, status?, prazo?, cor_hex?, chapeu_id? }  → 201 { projeto }
  router.post('/projetos', auth, async (req, res) => {
    const dados = await lerProjeto(req.body || {}, { parcial: false, db: pool, usuarioId: req.usuarioId });
    // Limite do plano Free: só conta se o projeto já nasce ativo/pausado
    if (CONTA_NO_LIMITE.includes(dados.status ?? 'ativo')) await verificarLimite(pool, req.usuarioId, 'projeto');
    const id = crypto.randomUUID(); // regra 4: a API gera o id
    await pool.query('INSERT INTO projetos SET ?', [{ ...dados, id, usuario_id: req.usuarioId }]);
    res.status(201).json({ projeto: await buscarProjeto(id, req.usuarioId) });
  });

  // GET /projetos/:id  → { projeto }
  router.get('/projetos/:id', auth, async (req, res) => {
    const projeto = await buscarProjeto(req.params.id, req.usuarioId);
    if (!projeto) return naoEncontrado(res, 'Projeto não encontrado.');
    res.json({ projeto });
  });

  // PATCH /projetos/:id  { qualquer campo do POST }  → { projeto }
  router.patch('/projetos/:id', auth, async (req, res) => {
    const atual = await buscarProjeto(req.params.id, req.usuarioId);
    if (!atual) return naoEncontrado(res, 'Projeto não encontrado.');
    const dados = await lerProjeto(req.body || {}, { parcial: true, db: pool, usuarioId: req.usuarioId });
    // Reativar um projeto concluído/arquivado também passa pelo limite do plano Free
    if (CONTA_NO_LIMITE.includes(dados.status) && !CONTA_NO_LIMITE.includes(atual.status)) {
      await verificarLimite(pool, req.usuarioId, 'projeto');
    }
    if (Object.keys(dados).length) {
      await pool.query('UPDATE projetos SET ? WHERE id = ? AND usuario_id = ?', [dados, req.params.id, req.usuarioId]);
    }
    res.json({ projeto: await buscarProjeto(req.params.id, req.usuarioId) });
  });

  // DELETE /projetos/:id  → 204  (apaga junto as tarefas, pelo ON DELETE CASCADE do banco)
  router.delete('/projetos/:id', auth, async (req, res) => {
    const [r] = await pool.query('DELETE FROM projetos WHERE id = ? AND usuario_id = ?', [req.params.id, req.usuarioId]);
    if (!r.affectedRows) return naoEncontrado(res, 'Projeto não encontrado.');
    res.status(204).end();
  });

  // ---------------------------------------------------------------
  // TAREFAS
  // ---------------------------------------------------------------

  // GET /projetos/:id/tarefas  → { tarefas: [...] }  (já na ordem do kanban)
  router.get('/projetos/:id/tarefas', auth, async (req, res) => {
    if (!(await buscarProjeto(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Projeto não encontrado.');
    const [tarefas] = await pool.query(
      'SELECT * FROM tarefas WHERE projeto_id = ? ORDER BY status, ordem, created_at',
      [req.params.id],
    );
    res.json({ tarefas });
  });

  // POST /projetos/:id/tarefas  { titulo, descricao?, status?, prioridade?, prazo?, ordem? }  → 201 { tarefa }
  router.post('/projetos/:id/tarefas', auth, async (req, res) => {
    if (!(await buscarProjeto(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Projeto não encontrado.');
    const dados = lerTarefa(req.body || {}, { parcial: false });
    const id = crypto.randomUUID();
    await pool.query('INSERT INTO tarefas SET ?', [{ ...dados, id, projeto_id: req.params.id }]);
    res.status(201).json({ tarefa: await buscarTarefa(id, req.usuarioId) });
  });

  // PATCH /tarefas/:id  { titulo?, descricao?, status?, prioridade?, prazo?, ordem? }  → { tarefa }
  // Arrastar no kanban = PATCH com { status, ordem }
  router.patch('/tarefas/:id', auth, async (req, res) => {
    if (!(await buscarTarefa(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Tarefa não encontrada.');
    const dados = lerTarefa(req.body || {}, { parcial: true });
    if (Object.keys(dados).length) {
      await pool.query('UPDATE tarefas SET ? WHERE id = ?', [dados, req.params.id]);
    }
    res.json({ tarefa: await buscarTarefa(req.params.id, req.usuarioId) });
  });

  // DELETE /tarefas/:id  → 204
  router.delete('/tarefas/:id', auth, async (req, res) => {
    if (!(await buscarTarefa(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Tarefa não encontrada.');
    await pool.query('DELETE FROM tarefas WHERE id = ?', [req.params.id]);
    res.status(204).end();
  });

  // ---------------------------------------------------------------
  // SUBTAREFAS
  // ---------------------------------------------------------------

  // GET /tarefas/:id/subtarefas  → { subtarefas: [...] }
  router.get('/tarefas/:id/subtarefas', auth, async (req, res) => {
    if (!(await buscarTarefa(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Tarefa não encontrada.');
    const [subtarefas] = await pool.query('SELECT * FROM subtarefas WHERE tarefa_id = ? ORDER BY ordem, id', [req.params.id]);
    res.json({ subtarefas: subtarefas.map(formatarSubtarefa) });
  });

  // POST /tarefas/:id/subtarefas  { titulo, ordem? }  → 201 { subtarefa }
  router.post('/tarefas/:id/subtarefas', auth, async (req, res) => {
    if (!(await buscarTarefa(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Tarefa não encontrada.');
    const dados = lerSubtarefa(req.body || {}, { parcial: false });
    // subtarefas usa AUTO_INCREMENT: o banco gera o id
    const [r] = await pool.query('INSERT INTO subtarefas SET ?', [{ ...dados, tarefa_id: req.params.id }]);
    res.status(201).json({ subtarefa: await buscarSubtarefa(r.insertId, req.usuarioId) });
  });

  // PATCH /subtarefas/:id  { titulo?, concluida?, ordem? }  → { subtarefa }
  router.patch('/subtarefas/:id', auth, async (req, res) => {
    if (!(await buscarSubtarefa(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Subtarefa não encontrada.');
    const dados = lerSubtarefa(req.body || {}, { parcial: true });
    if (Object.keys(dados).length) {
      await pool.query('UPDATE subtarefas SET ? WHERE id = ?', [dados, req.params.id]);
    }
    res.json({ subtarefa: await buscarSubtarefa(req.params.id, req.usuarioId) });
  });

  // DELETE /subtarefas/:id  → 204
  router.delete('/subtarefas/:id', auth, async (req, res) => {
    if (!(await buscarSubtarefa(req.params.id, req.usuarioId))) return naoEncontrado(res, 'Subtarefa não encontrada.');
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
