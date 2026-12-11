// Testes das fórmulas da precificação. Rodar dentro de apps/api:  npm test
// Os números são o exemplo da seção de precificação do documento.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  custoFixoMensal, custoHora, faixas, calcularHora, calcularServico, calcularProduto,
  totalProposta, taxaConversao, podeMudarStatus, validaAte,
} from '../src/lib/precificacao.js';

// Exemplo do documento: R$ 710/mês de custos fixos, R$ 3.000 de pró-labore, 120 h
const CUSTOS = [
  { valor: 180, periodicidade: 'mensal' },
  { valor: 220, periodicidade: 'mensal' },
  { valor: 250, periodicidade: 'mensal' },
  { valor: 120, periodicidade: 'anual' },
  { valor: 600, periodicidade: 'unico' },
];
const CFM = custoFixoMensal(CUSTOS);
const CH = custoHora({ cfm: CFM, proLabore: 3000, horasMes: 120 });
const IMP = 0.06;

test('custo fixo mensal: anual e único divididos por 12', () => {
  assert.equal(CFM, 710);
  assert.equal(custoFixoMensal([]), 0);
  assert.equal(custoFixoMensal([{ valor: '1200.00', periodicidade: 'anual' }]), 100); // DECIMAL vem como texto do MySQL
});

test('custo da hora', () => {
  assert.equal(Math.round(CH * 100) / 100, 30.92);
  assert.throws(() => custoHora({ cfm: 100, proLabore: 0, horasMes: 0 }), /horas produtivas/);
});

test('preço por hora (exemplo do documento)', () => {
  assert.deepEqual(calcularHora({ ch: CH, imposto: IMP, margem: 0.30 }), {
    custo_base: 30.92,
    faixas: { minimo: 32.89, ideal: 48.31, premium: 62.8 },
  });
});

test('preço por serviço (20 h + R$ 90, prazo de 15 dias)', () => {
  const r = calcularServico({ ch: CH, horas: 20, custosVariaveis: 90, prazoDias: 15, imposto: IMP, margem: 0.30 });
  assert.equal(r.custo_base, 708.33);
  assert.equal(r.urgente, false);
  assert.deepEqual(r.faixas, { minimo: 753.55, ideal: 1106.77, premium: 1438.8 });
});

test('serviço urgente (prazo < 7 dias) acrescenta 15% no ideal e no premium', () => {
  const normal = calcularServico({ ch: 50, horas: 10, prazoDias: 7, imposto: 0, margem: 0.2 });
  const urgente = calcularServico({ ch: 50, horas: 10, prazoDias: 6, imposto: 0, margem: 0.2 });
  assert.equal(urgente.urgente, true);
  assert.equal(urgente.faixas.minimo, normal.faixas.minimo);   // o mínimo não muda
  assert.equal(urgente.faixas.ideal, 718.75);                  // 500 / 0,8 × 1,15
});

test('preço por produto (R$ 40 + R$ 5 + 30 min, margem 40%)', () => {
  const r = calcularProduto({ ch: CH, material: 40, outros: 5, minutos: 30, imposto: IMP, margem: 0.40 });
  assert.equal(r.custo_base, 60.46);
  assert.deepEqual(r.faixas, { minimo: 64.32, ideal: 111.96, premium: 145.55 });
});

test('custo zero (sem custos e sem pró-labore) dá erro em vez de preço R$ 0,00', () => {
  const ch = custoHora({ cfm: 0, proLabore: 0, horasMes: 120 });
  assert.throws(() => calcularHora({ ch, imposto: IMP, margem: 0.30 }), /custo deu R\$ 0,00/);
  assert.throws(() => calcularServico({ ch, horas: 10, imposto: IMP, margem: 0.30 }), /custo deu R\$ 0,00/);
  assert.throws(() => calcularProduto({ ch, minutos: 30, imposto: IMP, margem: 0.30 }), /custo deu R\$ 0,00/);
  // com custo de verdade funciona, mesmo com a hora zerada
  assert.equal(calcularServico({ ch, horas: 10, custosVariaveis: 90, imposto: 0, margem: 0 }).custo_base, 90);
  assert.equal(calcularProduto({ ch, material: 40, imposto: 0, margem: 0 }).custo_base, 40);
});

test('markup divisor: a margem é mesmo 30% do preço', () => {
  const { ideal } = faixas(100, { imposto: 0.06, margem: 0.30 });
  assert.equal(ideal, 156.25);
  assert.equal(Math.round(ideal * 0.30 * 100) / 100, 46.88); // lucro
});

test('imposto + margem precisam ficar abaixo de 90%', () => {
  assert.throws(() => faixas(100, { imposto: 0.2, margem: 0.7 }), /abaixo de 90%/);
  assert.throws(() => faixas(100, { imposto: -0.1, margem: 0.3 }), /negativos/);
});

test('total da proposta', () => {
  const r = totalProposta([{ quantidade: 2, valor_unitario: 150.5 }, { quantidade: 1.5, valor_unitario: 0.1 }]);
  assert.deepEqual(r.itens.map((i) => i.valor_total), [301, 0.15]);
  assert.equal(r.valor_total, 301.15);
  assert.equal(totalProposta([]).valor_total, 0);
});

test('taxa de conversão', () => {
  assert.equal(taxaConversao(3, 1), 75);
  assert.equal(taxaConversao(1, 2), 33.3);
  assert.equal(taxaConversao(0, 0), null);
});

test('transições do funil', () => {
  assert.equal(podeMudarStatus('rascunho', 'enviada'), true);
  assert.equal(podeMudarStatus('rascunho', 'aceita'), false);
  assert.equal(podeMudarStatus('visualizada', 'recusada'), true);
  assert.equal(podeMudarStatus('aceita', 'rascunho'), false);
  assert.equal(podeMudarStatus('xyz', 'enviada'), false);
});

test('validade da proposta', () => {
  assert.equal(validaAte(null, 15), null);
  assert.equal(validaAte(new Date(2026, 11, 1), 15).getDate(), 16);
});
