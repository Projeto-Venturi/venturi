import { ErroValidacao } from './precificacao.js';

// Ajudantes de validação das rotas de precificação
// (mesmo jeito do projetos.js: lê o campo, confere e chama falhar() se estiver errado).

export { ErroValidacao };

export const texto = (v) => (typeof v === 'string' ? v.trim() : '');
export const tem = (obj, campo) => Object.prototype.hasOwnProperty.call(obj, campo);

// Erro que vira resposta 400 (ou outro status, ex.: 409)
export const falhar = (mensagem, status = 400) => { throw new ErroValidacao(mensagem, status); };

const DATA_RE = /^\d{4}-\d{2}-\d{2}$/;
const MES_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

// Número vindo do JSON. Aceita 12.5 ou "12.5" (não aceita "12,5": o front converte).
function numero(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && v.trim() !== '' && /^-?\d+(\.\d+)?$/.test(v.trim())) return Number(v);
  return NaN;
}

// Dinheiro em R$ com no máximo 2 casas. max padrão = limite do DECIMAL(10,2).
export function lerDinheiro(v, nome, { min = 0, aceitaZero = false, max = 99999999.99 } = {}) {
  const n = numero(v);
  if (!Number.isFinite(n)) falhar(`Informe ${nome} (número, ex.: 150.50).`);
  if (aceitaZero ? n < min : n <= min) falhar(`${primeiraMaiuscula(nome)} precisa ser maior que ${aceitaZero ? 'ou igual a ' : ''}${min}.`);
  if (n > max) falhar(`${primeiraMaiuscula(nome)} está alto demais.`);
  if (Math.round(n * 100) !== Math.round(n * 100 * 1e6) / 1e6) falhar(`${primeiraMaiuscula(nome)} pode ter no máximo 2 casas decimais.`);
  return Math.round(n * 100) / 100;
}

export function lerNumero(v, nome, { min = 0, max = Infinity, inteiro = false, aceitaMin = true } = {}) {
  const n = numero(v);
  if (!Number.isFinite(n) || (inteiro && !Number.isInteger(n))) falhar(`Informe ${nome} (${inteiro ? 'número inteiro' : 'número'}).`);
  if ((aceitaMin ? n < min : n <= min) || n > max) {
    falhar(`${primeiraMaiuscula(nome)} precisa estar entre ${min} e ${max}${aceitaMin ? '' : ' (sem ser ' + min + ')'}.`);
  }
  return n;
}

// Data no formato AAAA-MM-DD e que exista no calendário
export function lerData(v, nome = 'a data') {
  if (typeof v !== 'string' || !DATA_RE.test(v)) falhar(`Informe ${nome} no formato AAAA-MM-DD.`);
  const [a, m, d] = v.split('-').map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  if (dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) falhar(`${primeiraMaiuscula(nome)} não existe no calendário.`);
  return v;
}

// Filtro ?mes=AAAA-MM → [primeiro dia, primeiro dia do mês seguinte) em texto, para o BETWEEN/>= <
export function intervaloDoMes(mes) {
  if (!MES_RE.test(mes)) falhar('Mês inválido. Use o formato AAAA-MM.');
  const [a, m] = mes.split('-').map(Number);
  const proximo = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`;
  return [`${mes}-01`, `${proximo}-01`];
}

// O MySQL devolve DECIMAL como texto ("180.00"). Converte para número antes de mandar ao front.
export function comNumeros(linha, campos) {
  if (!linha) return linha;
  const copia = { ...linha };
  for (const c of campos) if (copia[c] !== null && copia[c] !== undefined) copia[c] = Number(copia[c]);
  return copia;
}

// Middleware de erro do router: ErroValidacao vira { erro } com o status certo
// eslint-disable-next-line no-unused-vars
export function tratarErroValidacao(err, req, res, next) {
  if (err instanceof ErroValidacao) return res.status(err.status).json({ erro: err.message });
  next(err);
}

function primeiraMaiuscula(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
