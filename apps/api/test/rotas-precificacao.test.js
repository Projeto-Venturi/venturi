// Testes das rotas da Precificação (casos de erro da seção de testes do documento).
// Rodar dentro de apps/api:  npm test
//
// Não precisa de MySQL: o "pool" é simulado. Cada teste diz o que o banco devolve e
// o pool anota todas as consultas, para conferir que elas filtram pelo usuário logado.
// O SQL em si (sintaxe, colunas) só é testado com o banco de verdade.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { gerarAccessToken } from '../src/lib/tokens.js';

const SEGREDO = 'segredo-de-teste';
const DONA = '11111111-1111-1111-1111-111111111111';
const TOKEN_PUBLICO = 'a'.repeat(32);

// ---------- pool simulado ----------
let regras = [];
let consultas = [];
const pool = {
  async query(sql, params = []) {
    consultas.push({ sql, params });
    const regra = regras.find(([re]) => re.test(sql));
    if (!regra) throw new Error('Consulta não esperada no teste: ' + sql.replace(/\s+/g, ' ').slice(0, 120));
    return regra[1](params, sql);
  },
  async getConnection() {
    return { ...pool, beginTransaction: async () => {}, commit: async () => {}, rollback: async () => {}, release: () => {} };
  },
};
// banco(): define o que cada consulta devolve. Ex.: banco([/FROM propostas/, () => [[proposta]]])
const banco = (...lista) => { regras = lista; consultas = []; };

// ---------- servidor ----------
let servidor;
let url;
before(async () => {
  servidor = createApp({ pool, jwtSecret: SEGREDO, limitarTentativas: false }).listen(0);
  url = `http://localhost:${servidor.address().port}`;
});
after(() => servidor.close());

const tokenDa = (usuarioId) => gerarAccessToken(usuarioId, SEGREDO);
async function chamar(metodo, rota, { corpo, usuario = DONA, semLogin = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (!semLogin) headers.Authorization = 'Bearer ' + tokenDa(usuario);
  const r = await fetch(url + rota, { method: metodo, headers, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  return { status: r.status, corpo: r.status === 204 ? null : await r.json() };
}

// Toda consulta às tabelas da precificação precisa levar o id do usuário logado
// (no WHERE ou no INSERT). itens_proposta não tem usuario_id: é acessada depois de conferir a proposta.
function conferirIsolamento(usuarioId) {
  const tabelas = /\b(custos_fixos|custos_variaveis|propostas|config_precificacao)\b/;
  for (const { sql, params } of consultas) {
    if (!tabelas.test(sql) || /^\s*(SELECT|DELETE) .*itens_proposta/s.test(sql)) continue;
    const temUsuario = params.some((p) => p === usuarioId || (p && typeof p === 'object' && p.usuario_id === usuarioId));
    assert.ok(temUsuario, 'Consulta sem filtro de usuário: ' + sql.replace(/\s+/g, ' ').slice(0, 100));
  }
}

const proposta = (extra = {}) => ({
  id: '22222222-2222-2222-2222-222222222222', usuario_id: DONA, cliente_nome: 'Ana', cliente_email: 'ana@email.com',
  titulo: 'Identidade visual', texto_intro: null, valor_total: '1800.00', status: 'rascunho', token_publico: TOKEN_PUBLICO,
  validade_dias: 15, created_at: new Date(), enviada_em: null, visualizada_em: null, aceita_em: null, recusada_em: null,
  motivo_recusa: null, ...extra,
});

// =====================================================================
// 1. Login e isolamento entre usuários
// =====================================================================

test('sem token → 401 em todas as rotas com login', async () => {
  banco(); // nenhuma consulta pode acontecer
  for (const [metodo, rota] of [
    ['GET', '/custos-fixos'], ['GET', '/custos-variaveis'], ['GET', '/precificacao/config'],
    ['POST', '/precificacao/calcular'], ['GET', '/propostas'], ['GET', '/propostas/funil'], ['GET', '/propostas/x'],
  ]) {
    const r = await chamar(metodo, rota, { semLogin: true });
    assert.equal(r.status, 401, `${metodo} ${rota}`);
  }
  assert.equal(consultas.length, 0);
});

test('custo de outra pessoa → 404 (editar e excluir)', async () => {
  // o banco não acha: o WHERE tem o usuario_id de quem está logado
  banco([/FROM custos_fixos WHERE id = \?/, () => [[]]], [/UPDATE custos_fixos SET ativo = 0/, () => [{ affectedRows: 0 }]],
    [/FROM custos_variaveis cv/, () => [[]]], [/DELETE FROM custos_variaveis/, () => [{ affectedRows: 0 }]]);
  const intrusa = '99999999-9999-9999-9999-999999999999';
  assert.equal((await chamar('PATCH', '/custos-fixos/5', { corpo: { valor: 1 }, usuario: intrusa })).status, 404);
  assert.equal((await chamar('DELETE', '/custos-fixos/5', { usuario: intrusa })).status, 404);
  assert.equal((await chamar('PATCH', '/custos-variaveis/5', { corpo: { valor: 1 }, usuario: intrusa })).status, 404);
  assert.equal((await chamar('DELETE', '/custos-variaveis/5', { usuario: intrusa })).status, 404);
  conferirIsolamento(intrusa);
});

test('proposta de outra pessoa → 404 (ver, editar, mudar status, excluir, novo link)', async () => {
  banco([/FROM propostas p WHERE p\.id = \? AND p\.usuario_id = \?/, () => [[]]], [/UPDATE propostas SET token_publico/, () => [{ affectedRows: 0 }]]);
  const intrusa = '99999999-9999-9999-9999-999999999999';
  const id = '/propostas/22222222-2222-2222-2222-222222222222';
  for (const [metodo, rota, corpo] of [
    ['GET', id], ['PATCH', id, { titulo: 'x' }], ['PATCH', id + '/status', { status: 'enviada' }], ['DELETE', id], ['POST', id + '/novo-link'],
  ]) {
    const r = await chamar(metodo, rota, { corpo, usuario: intrusa });
    assert.equal(r.status, 404, `${metodo} ${rota}`);
    assert.match(r.corpo.erro, /não encontrada/);
  }
  conferirIsolamento(intrusa);
});

test('listas filtram pelo usuário logado', async () => {
  banco([/CURRENT_DATE, '%Y-%m'\) AS mes/, () => [[{ mes: '2026-12' }]]], [/FROM custos_fixos/, () => [[]]], [/SUM\(valor\)/, () => [[{ total: 0 }]]], [/FROM custos_variaveis/, () => [[]]], [/FROM config_precificacao/, () => [[]]],
    [/FROM propostas/, () => [[]]], [/SELECT plano FROM usuarios/, () => [[{ plano: 'pro' }]]]);
  for (const rota of ['/custos-fixos', '/custos-variaveis?mes=2026-12', '/precificacao/config', '/precificacao/resumo', '/propostas', '/propostas/funil']) {
    assert.equal((await chamar('GET', rota)).status, 200, rota);
  }
  conferirIsolamento(DONA);
});

// =====================================================================
// 2. Dados inválidos → 400 com mensagem em português (sem ir ao banco)
// =====================================================================

test('custo fixo inválido → 400', async () => {
  banco();
  const casos = [
    [{ descricao: 'Contador', valor: -10, periodicidade: 'mensal' }, /maior que 0/],
    [{ descricao: '', valor: 10, periodicidade: 'mensal' }, /descrição/],
    [{ descricao: 'Contador', valor: 10, periodicidade: 'semanal' }, /Periodicidade inválida/],
    [{ descricao: 'Contador', valor: 10.555, periodicidade: 'mensal' }, /2 casas/],
    [{ descricao: 'Contador', valor: 'dez', periodicidade: 'mensal' }, /Informe o valor/],
  ];
  for (const [corpo, msg] of casos) {
    const r = await chamar('POST', '/custos-fixos', { corpo });
    assert.equal(r.status, 400, JSON.stringify(corpo));
    assert.match(r.corpo.erro, msg);
  }
  assert.equal(consultas.length, 0);
});

test('custo variável com data errada → 400', async () => {
  banco();
  for (const data of ['2026-02-30', '11/12/2026', '']) {
    const r = await chamar('POST', '/custos-variaveis', { corpo: { descricao: 'Material', valor: 10, data } });
    assert.equal(r.status, 400, data);
    assert.match(r.corpo.erro, /data|calendário/i);
  }
});

test('custo variável com projeto de outra pessoa → 400 "Projeto não encontrado"', async () => {
  banco([/FROM projetos WHERE id = \? AND usuario_id = \?/, () => [[]]]);
  const r = await chamar('POST', '/custos-variaveis', { corpo: { descricao: 'Material', valor: 10, data: '2026-12-11', projeto_id: 'p-de-outra' } });
  assert.equal(r.status, 400);
  assert.equal(r.corpo.erro, 'Projeto não encontrado.');
  assert.deepEqual(consultas[0].params, ['p-de-outra', DONA]);
});

test('calculadora: imposto + margem ≥ 90% e tipo inválido → 400', async () => {
  banco([/FROM config_precificacao/, () => [[{ pro_labore: '3000.00', horas_mes: 120, imposto_pct: '6.00', margem_pct: '30.00' }]]],
    [/FROM custos_fixos/, () => [[{ valor: '710.00', periodicidade: 'mensal' }]]]);
  let r = await chamar('PUT', '/precificacao/config', { corpo: { imposto_pct: 20, margem_pct: 70 } });
  assert.equal(r.status, 400);
  assert.match(r.corpo.erro, /abaixo de 90%/);
  r = await chamar('POST', '/precificacao/calcular', { corpo: { tipo: 'diaria' } });
  assert.equal(r.status, 400);
  assert.match(r.corpo.erro, /Tipo inválido/);
  r = await chamar('POST', '/precificacao/calcular', { corpo: { tipo: 'hora' } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.corpo.faixas, { minimo: 32.89, ideal: 48.31, premium: 62.8 }); // exemplo do documento
});

test('proposta inválida → 400', async () => {
  banco();
  const casos = [
    [{ titulo: 'Site' }, /nome do cliente/],
    [{ cliente_nome: 'Ana' }, /título/],
    [{ cliente_nome: 'Ana', titulo: 'Site', cliente_email: 'ana@' }, /E-mail/],
    [{ cliente_nome: 'Ana', titulo: 'Site', itens: [{ descricao: '', valor_unitario: 10 }] }, /Item 1/],
    [{ cliente_nome: 'Ana', titulo: 'Site', itens: [{ descricao: 'Logo', valor_unitario: -5 }] }, /item 1/],
  ];
  for (const [corpo, msg] of casos) {
    const r = await chamar('POST', '/propostas', { corpo });
    assert.equal(r.status, 400, JSON.stringify(corpo));
    assert.match(r.corpo.erro, msg);
  }
  assert.equal(consultas.length, 0);
});

// =====================================================================
// 3. Regras do funil → 409
// =====================================================================

function bancoComProposta(p, itens = [{ id: 1, descricao: 'Logo', quantidade: '1.00', valor_unitario: '1800.00', valor_total: '1800.00', ordem: 0 }]) {
  banco([/FROM propostas p WHERE p\.id = \? AND p\.usuario_id = \?/, () => [[p]]], [/FROM itens_proposta/, () => [itens]],
    [/UPDATE propostas SET status = \?/, () => [{ affectedRows: 1 }]]);
}

test('editar proposta aceita ou recusada → 409', async () => {
  for (const status of ['aceita', 'recusada']) {
    bancoComProposta(proposta({ status }));
    const r = await chamar('PATCH', '/propostas/22222222-2222-2222-2222-222222222222', { corpo: { titulo: 'Novo' } });
    assert.equal(r.status, 409, status);
    assert.match(r.corpo.erro, /não pode mais ser editada/);
  }
});

test('mudança de status fora das transições → 409', async () => {
  const casos = [['rascunho', 'aceita'], ['aceita', 'rascunho'], ['recusada', 'enviada']];
  for (const [atual, novo] of casos) {
    bancoComProposta(proposta({ status: atual }));
    const r = await chamar('PATCH', '/propostas/22222222-2222-2222-2222-222222222222/status', { corpo: { status: novo } });
    assert.equal(r.status, 409, `${atual} → ${novo}`);
  }
  // "visualizada" só a página pública marca
  bancoComProposta(proposta({ status: 'enviada' }));
  const r = await chamar('PATCH', '/propostas/22222222-2222-2222-2222-222222222222/status', { corpo: { status: 'visualizada' } });
  assert.equal(r.status, 400);
});

test('enviar proposta sem itens → 400', async () => {
  bancoComProposta(proposta(), []);
  const r = await chamar('PATCH', '/propostas/22222222-2222-2222-2222-222222222222/status', { corpo: { status: 'enviada' } });
  assert.equal(r.status, 400);
  assert.match(r.corpo.erro, /pelo menos um item/);
});

test('excluir proposta que não é rascunho → 409', async () => {
  bancoComProposta(proposta({ status: 'enviada' }));
  const r = await chamar('DELETE', '/propostas/22222222-2222-2222-2222-222222222222');
  assert.equal(r.status, 409);
});

test('plano Free: 6ª proposta do mês e funil → 403 limite_plano', async () => {
  banco([/SELECT plano FROM usuarios/, () => [[{ plano: 'free' }]]], [/COUNT\(\*\) AS projetos/, () => [[{ projetos: 0 }]]],
    [/COUNT\(\*\) AS propostas/, () => [[{ propostas: 5 }]]], [/ia_uso_diario/, () => [[]]]);
  let r = await chamar('POST', '/propostas', { corpo: { cliente_nome: 'Ana', titulo: 'Site' } });
  assert.equal(r.status, 403);
  assert.equal(r.corpo.codigo, 'limite_plano');
  r = await chamar('GET', '/propostas/funil');
  assert.equal(r.status, 403);
  assert.equal(r.corpo.codigo, 'limite_plano');
});

// =====================================================================
// 4. Link público (sem login)
// =====================================================================

// Banco do link público: guarda o status da proposta e muda quando a rota faz UPDATE
function bancoPublico(p) {
  const atual = { ...p, profissional_nome: 'Maria', profissional_plano: 'free' };
  banco(
    [/FROM propostas p JOIN usuarios u/, (params) => [params[0] === atual.token_publico && atual.status !== 'rascunho' ? [{ ...atual }] : []]],
    [/UPDATE propostas SET status = 'visualizada'/, () => { atual.status = 'visualizada'; atual.visualizada_em = new Date('2026-12-11T10:00:00Z'); return [{ affectedRows: 1 }]; }],
    [/SET status = 'aceita', aceita_em = NOW\(\)/, () => { Object.assign(atual, { status: 'aceita', aceita_em: '2026-12-11 10:05:00' }); return [{ affectedRows: 1 }]; }],
    [/SET status = 'recusada', recusada_em = NOW\(\), motivo_recusa = \?/, (params) => {
      Object.assign(atual, { status: 'recusada', recusada_em: '2026-12-11 10:05:00', motivo_recusa: params[0] });
      return [{ affectedRows: 1 }];
    }],
    [/FROM itens_proposta/, () => [[{ descricao: 'Logo', quantidade: '1.00', valor_unitario: '1800.00', valor_total: '1800.00' }]]],
  );
  return atual;
}

test('token inválido ("abc") → 404 sem ir ao banco', async () => {
  banco();
  for (const token of ['abc', 'A'.repeat(32), 'a'.repeat(31), "' OR 1=1 --"]) {
    const r = await chamar('GET', '/publico/propostas/' + encodeURIComponent(token), { semLogin: true });
    assert.equal(r.status, 404, token);
  }
  assert.equal(consultas.length, 0);
});

test('rascunho não aparece no link → 404; aceitar rascunho → 404', async () => {
  bancoPublico(proposta({ status: 'rascunho' }));
  assert.equal((await chamar('GET', '/publico/propostas/' + TOKEN_PUBLICO, { semLogin: true })).status, 404);
  assert.equal((await chamar('POST', `/publico/propostas/${TOKEN_PUBLICO}/aceitar`, { semLogin: true })).status, 404);
});

test('JSON público não tem id, usuario_id, e-mails nem token', async () => {
  bancoPublico(proposta({ status: 'visualizada', enviada_em: new Date() }));
  const r = await chamar('GET', '/publico/propostas/' + TOKEN_PUBLICO, { semLogin: true });
  assert.equal(r.status, 200);
  const texto = JSON.stringify(r.corpo);
  for (const proibido of ['"id"', 'usuario_id', 'token_publico', TOKEN_PUBLICO, DONA, 'ana@email.com', 'motivo_recusa']) {
    assert.ok(!texto.includes(proibido), 'vazou: ' + proibido);
  }
  assert.equal(r.corpo.proposta.profissional.nome, 'Maria');
  assert.equal(r.corpo.proposta.marca_venturi, true); // Free
});

test('abrir o link duas vezes: vira visualizada só na primeira e visualizada_em não muda', async () => {
  const atual = bancoPublico(proposta({ status: 'enviada', enviada_em: new Date() }));
  const r1 = await chamar('GET', '/publico/propostas/' + TOKEN_PUBLICO, { semLogin: true });
  assert.equal(r1.corpo.proposta.status, 'visualizada');
  const primeira = atual.visualizada_em;
  const updates1 = consultas.filter((c) => /UPDATE/.test(c.sql)).length;
  const r2 = await chamar('GET', '/publico/propostas/' + TOKEN_PUBLICO, { semLogin: true });
  assert.equal(r2.corpo.proposta.status, 'visualizada');
  assert.equal(consultas.filter((c) => /UPDATE/.test(c.sql)).length, updates1, 'a 2ª abertura não pode fazer UPDATE');
  assert.equal(atual.visualizada_em, primeira);
});

test('aceitar e recusar pelo link', async () => {
  let atual = bancoPublico(proposta({ status: 'visualizada', enviada_em: new Date() }));
  let r = await chamar('POST', `/publico/propostas/${TOKEN_PUBLICO}/aceitar`, { semLogin: true });
  assert.equal(r.status, 200);
  assert.equal(atual.status, 'aceita');
  assert.ok(atual.aceita_em);
  r = await chamar('POST', `/publico/propostas/${TOKEN_PUBLICO}/recusar`, { semLogin: true });
  assert.equal(r.status, 409, 'já aceita não pode recusar');

  atual = bancoPublico(proposta({ status: 'enviada', enviada_em: new Date() }));
  r = await chamar('POST', `/publico/propostas/${TOKEN_PUBLICO}/recusar`, { corpo: { motivo: 'Prazo curto' }, semLogin: true });
  assert.equal(r.status, 200);
  assert.equal(atual.status, 'recusada');
  assert.equal(atual.motivo_recusa, 'Prazo curto');
});

test('proposta vencida (o MySQL calcula) não pode ser aceita → 409', async () => {
  bancoPublico(proposta({ status: 'enviada', enviada_em: '2026-11-11 10:00:00', valida_ate: '2026-11-26 10:00:00', vencida: 1 }));
  const r = await chamar('POST', `/publico/propostas/${TOKEN_PUBLICO}/aceitar`, { semLogin: true });
  assert.equal(r.status, 409);
  assert.match(r.corpo.erro, /venceu em 26\/11\/2026/);
  assert.ok(consultas.some((c) => /DATE_ADD\(p\.enviada_em, INTERVAL p\.validade_dias DAY\)/.test(c.sql)), 'validade calculada no SQL');
});

// Revisão da Júlia: a validade vinha em UTC ("...T14:14:38.000Z") e as outras datas no fuso do banco
test('valida_ate volta no formato do banco, sem converter fuso', async () => {
  bancoPublico(proposta({ status: 'visualizada', enviada_em: '2026-12-11 14:14:38', valida_ate: '2026-12-26 14:14:38', vencida: 0 }));
  let r = await chamar('GET', '/publico/propostas/' + TOKEN_PUBLICO, { semLogin: true });
  assert.equal(r.corpo.proposta.valida_ate, '2026-12-26 14:14:38');
  assert.equal(r.corpo.proposta.vencida, false);
  bancoComProposta(proposta({ status: 'enviada', enviada_em: '2026-12-11 14:14:38', valida_ate: '2026-12-26 14:14:38', vencida: 0 }));
  r = await chamar('GET', '/propostas/22222222-2222-2222-2222-222222222222');
  assert.equal(r.corpo.proposta.valida_ate, '2026-12-26 14:14:38');
  assert.equal(r.corpo.proposta.vencida, false);
});

test('datas gravadas com NOW() do MySQL, nunca com a hora do servidor da API', async () => {
  const semDataDoJs = () => consultas.every((c) => !c.params.some((x) => x instanceof Date || (x && typeof x === 'object' && Object.values(x).some((v) => v instanceof Date))));
  for (const [atual, novo, coluna] of [['rascunho', 'enviada', 'enviada_em = NOW()'], ['enviada', 'aceita', 'aceita_em = NOW()'], ['visualizada', 'recusada', 'recusada_em = NOW()']]) {
    bancoComProposta(proposta({ status: atual }));
    const r = await chamar('PATCH', '/propostas/22222222-2222-2222-2222-222222222222/status', { corpo: { status: novo } });
    assert.equal(r.status, 200, `${atual} → ${novo}`);
    assert.ok(consultas.some((c) => c.sql.includes(coluna)), coluna);
    assert.ok(semDataDoJs(), 'mandou uma data do JavaScript para o banco');
  }
  bancoPublico(proposta({ status: 'enviada', enviada_em: '2026-12-11 10:00:00' }));
  await chamar('POST', `/publico/propostas/${TOKEN_PUBLICO}/aceitar`, { semLogin: true });
  assert.ok(semDataDoJs());
});
