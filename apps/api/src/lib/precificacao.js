// ============================================================
// Fórmulas da Precificação (funções puras: sem banco, sem Express).
// São as mesmas fórmulas da seção de precificação do documento.
//
// Símbolos:
//   CFM = custo fixo mensal        PL = pró-labore
//   H   = horas produtivas no mês  CH = custo da hora
//   i   = imposto (decimal)        m  = margem (decimal)
// ============================================================

export const PREMIUM = 0.30;            // faixa premium = ideal + 30%
export const TAXA_URGENCIA = 0.15;      // serviço com prazo curto: ideal e premium + 15%
export const PRAZO_URGENTE_DIAS = 7;    // "prazo curto" = menos de 7 dias
export const LIMITE_IMPOSTO_MARGEM = 0.9;

// Erro de regra de negócio. A rota transforma em resposta 400 (ou no status informado).
export class ErroValidacao extends Error {
  constructor(mensagem, status = 400) {
    super(mensagem);
    this.status = status;
  }
}

// Arredonda para centavos só no final das contas
export const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

// (1) CFM = soma dos mensais + (anuais + únicos) / 12
//     O custo único é diluído em 12 meses. Recebe só os custos ativos.
export function custoFixoMensal(custos) {
  return custos.reduce((soma, c) => soma + Number(c.valor) / (c.periodicidade === 'mensal' ? 1 : 12), 0);
}

// (2) CH = (CFM + PL) / H
export function custoHora({ cfm, proLabore, horasMes }) {
  if (!(horasMes > 0)) throw new ErroValidacao('Informe as horas produtivas do mês (maior que zero).');
  return (cfm + proLabore) / horasMes;
}

// (3) e (4) Markup divisor e as 3 faixas
//     mínimo  = c / (1 - i)          → paga custo e imposto, lucro zero
//     ideal   = c / (1 - i - m)
//     premium = ideal × (1 + PREMIUM)
//     urgente: ideal e premium × (1 + TAXA_URGENCIA)
export function faixas(custo, { imposto, margem, urgente = false }) {
  if (imposto < 0 || margem < 0) throw new ErroValidacao('Imposto e margem não podem ser negativos.');
  // Compara arredondado: em JS 0.2 + 0.7 dá 0.8999999999999999
  if (Math.round((imposto + margem) * 1e6) >= LIMITE_IMPOSTO_MARGEM * 1e6) {
    throw new ErroValidacao('Imposto + margem precisam ficar abaixo de 90%.');
  }
  const acrescimo = urgente ? 1 + TAXA_URGENCIA : 1;
  const ideal = (custo / (1 - imposto - margem)) * acrescimo;
  return {
    minimo: r2(custo / (1 - imposto)),
    ideal: r2(ideal),
    premium: r2(ideal * (1 + PREMIUM)),
  };
}

// (5) Custo base de cada tipo de cobrança

// Custo zero dá preço zero nas 3 faixas: acontece quando a pessoa ainda não
// cadastrou custos fixos nem pró-labore. Melhor avisar do que mostrar R$ 0,00.
function exigirCusto(custo) {
  if (!(custo > 0)) {
    throw new ErroValidacao('O custo deu R$ 0,00. Cadastre seus custos fixos ou informe o pró-labore na configuração da calculadora.');
  }
}

export function calcularHora({ ch, imposto, margem }) {
  exigirCusto(ch);
  return { custo_base: r2(ch), faixas: faixas(ch, { imposto, margem }) };
}

// c = horas × CH + custos variáveis; prazo menor que 7 dias = urgente
export function calcularServico({ ch, horas, custosVariaveis = 0, prazoDias = null, imposto, margem }) {
  const custo = horas * ch + custosVariaveis;
  exigirCusto(custo);
  const urgente = prazoDias !== null && prazoDias < PRAZO_URGENTE_DIAS;
  return { custo_base: r2(custo), urgente, faixas: faixas(custo, { imposto, margem, urgente }) };
}

// c = material + outros custos diretos + (minutos / 60) × CH   (por unidade)
export function calcularProduto({ ch, material = 0, outros = 0, minutos = 0, imposto, margem }) {
  const maoDeObra = (minutos / 60) * ch;
  const custo = material + outros + maoDeObra;
  exigirCusto(custo);
  return { custo_base: r2(custo), mao_de_obra: r2(maoDeObra), faixas: faixas(custo, { imposto, margem }) };
}

// (6) item.valor_total = quantidade × valor_unitario; proposta.valor_total = soma dos itens
export function totalProposta(itens) {
  const comTotal = itens.map((it) => ({ ...it, valor_total: r2(it.quantidade * it.valor_unitario) }));
  return { itens: comTotal, valor_total: r2(comTotal.reduce((s, it) => s + it.valor_total, 0)) };
}

// (7) Taxa de conversão = aceitas / (aceitas + recusadas) × 100
//     null quando nenhuma proposta foi decidida (não dá para dividir por zero)
export function taxaConversao(aceitas, recusadas) {
  const decididas = aceitas + recusadas;
  return decididas ? Math.round((aceitas / decididas) * 1000) / 10 : null;
}

// ------------------------------------------------------------
// Funil de propostas
// ------------------------------------------------------------
export const STATUS_PROPOSTA = ['rascunho', 'enviada', 'visualizada', 'aceita', 'recusada'];

// Para onde cada status pode ir. "visualizada" só a página pública marca.
export const TRANSICOES = {
  rascunho: ['enviada'],
  enviada: ['visualizada', 'aceita', 'recusada', 'rascunho'],
  visualizada: ['aceita', 'recusada', 'rascunho'],
  aceita: [],
  recusada: [],
};

export const podeMudarStatus = (atual, novo) => (TRANSICOES[atual] || []).includes(novo);
export const statusFinal = (status) => status === 'aceita' || status === 'recusada';

// Data limite da proposta: enviada_em + validade_dias (null se ainda não foi enviada)
export function validaAte(enviadaEm, validadeDias) {
  if (!enviadaEm) return null;
  const d = new Date(enviadaEm);
  d.setDate(d.getDate() + Number(validadeDias));
  return d;
}
