import { Router } from 'express';
import { autenticar } from '../middleware/autenticar.js';
import {
  custoFixoMensal, custoHora, calcularHora, calcularServico, calcularProduto, r2, LIMITE_IMPOSTO_MARGEM,
} from '../lib/precificacao.js';
import { tem, falhar, lerDinheiro, lerNumero, intervaloDoMes, comNumeros, tratarErroValidacao } from '../lib/validacao.js';

// Rotas da Calculadora de Preço: configuração do usuário, resumo dos custos e o cálculo.
// As fórmulas ficam em lib/precificacao.js; aqui só lemos o banco e conferimos os dados.

const TIPOS = ['hora', 'servico', 'produto'];
const CAMPOS_CONFIG = ['pro_labore', 'horas_mes', 'imposto_pct', 'margem_pct'];

// Mesmos valores DEFAULT da tabela config_precificacao (migração 002)
const CONFIG_PADRAO = { pro_labore: 0, horas_mes: 120, imposto_pct: 6, margem_pct: 30 };

const lerPct = (v, nome) => lerNumero(v, nome, { min: 0, max: 89.99 });

// Lê a config. No PUT, o que não vier continua como estava.
function lerConfig(body, atual) {
  const dados = { ...atual };
  if (tem(body, 'pro_labore')) dados.pro_labore = lerDinheiro(body.pro_labore, 'o pró-labore', { aceitaZero: true });
  if (tem(body, 'horas_mes')) dados.horas_mes = lerNumero(body.horas_mes, 'as horas do mês', { min: 1, max: 744, inteiro: true });
  if (tem(body, 'imposto_pct')) dados.imposto_pct = lerPct(body.imposto_pct, 'o imposto (%)');
  if (tem(body, 'margem_pct')) dados.margem_pct = lerPct(body.margem_pct, 'a margem (%)');
  if (dados.imposto_pct + dados.margem_pct >= LIMITE_IMPOSTO_MARGEM * 100) falhar('Imposto + margem precisam ficar abaixo de 90%.');
  return dados;
}

export function rotasPrecificacao({ pool, jwtSecret }) {
  const router = Router();
  const auth = autenticar(jwtSecret);

  // Config do usuário, ou o padrão se ele nunca salvou
  async function buscarConfig(usuarioId) {
    const [linhas] = await pool.query(
      `SELECT ${CAMPOS_CONFIG.join(', ')} FROM config_precificacao WHERE usuario_id = ?`,
      [usuarioId],
    );
    return linhas[0] ? comNumeros(linhas[0], CAMPOS_CONFIG) : { ...CONFIG_PADRAO };
  }

  async function buscarCfm(usuarioId) {
    const [custos] = await pool.query(
      'SELECT valor, periodicidade FROM custos_fixos WHERE usuario_id = ? AND ativo = 1',
      [usuarioId],
    );
    return custoFixoMensal(custos);
  }

  // Soma dos custos variáveis de um projeto (só se o projeto for do usuário)
  async function somaVariaveisDoProjeto(projetoId, usuarioId) {
    const [projetos] = await pool.query('SELECT id FROM projetos WHERE id = ? AND usuario_id = ?', [projetoId, usuarioId]);
    if (!projetos.length) falhar('Projeto não encontrado.');
    const [[{ total }]] = await pool.query(
      'SELECT COALESCE(SUM(valor), 0) AS total FROM custos_variaveis WHERE projeto_id = ? AND usuario_id = ?',
      [projetoId, usuarioId],
    );
    return Number(total);
  }

  // GET /precificacao/config  → { config }
  router.get('/precificacao/config', auth, async (req, res) => {
    res.json({ config: await buscarConfig(req.usuarioId) });
  });

  // PUT /precificacao/config  { pro_labore?, horas_mes?, imposto_pct?, margem_pct? }  → { config }
  router.put('/precificacao/config', auth, async (req, res) => {
    const config = lerConfig(req.body || {}, await buscarConfig(req.usuarioId));
    await pool.query(
      `INSERT INTO config_precificacao (usuario_id, pro_labore, horas_mes, imposto_pct, margem_pct)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE pro_labore = VALUES(pro_labore), horas_mes = VALUES(horas_mes),
                               imposto_pct = VALUES(imposto_pct), margem_pct = VALUES(margem_pct)`,
      [req.usuarioId, config.pro_labore, config.horas_mes, config.imposto_pct, config.margem_pct],
    );
    res.json({ config: await buscarConfig(req.usuarioId) });
  });

  // GET /precificacao/resumo  (?mes=AAAA-MM, padrão: mês atual)
  // → { custo_fixo_mensal, custos_variaveis_mes, custo_hora, config }: os campos "(auto)" da calculadora
  router.get('/precificacao/resumo', auth, async (req, res) => {
    // O mês atual vem do banco, no mesmo fuso das datas gravadas. Com new Date() o servidor
    // (em UTC) acharia que já é o mês seguinte no último dia do mês depois das 21h.
    let mes = req.query.mes ? String(req.query.mes) : null;
    if (!mes) [[{ mes }]] = await pool.query("SELECT DATE_FORMAT(CURRENT_DATE, '%Y-%m') AS mes");
    const [inicio, fim] = intervaloDoMes(mes);

    const [config, cfm] = await Promise.all([buscarConfig(req.usuarioId), buscarCfm(req.usuarioId)]);
    const [[{ total }]] = await pool.query(
      'SELECT COALESCE(SUM(valor), 0) AS total FROM custos_variaveis WHERE usuario_id = ? AND data >= ? AND data < ?',
      [req.usuarioId, inicio, fim],
    );
    res.json({
      mes,
      custo_fixo_mensal: r2(cfm),
      custos_variaveis_mes: r2(Number(total)),
      custo_hora: r2(custoHora({ cfm, proLabore: config.pro_labore, horasMes: config.horas_mes })),
      config,
    });
  });

  // POST /precificacao/calcular
  //   { tipo: 'hora' }
  //   { tipo: 'servico', horas, projeto_id?, custos_extras?, prazo_dias? }
  //   { tipo: 'produto', material?, outros?, minutos? }
  //   Todos aceitam margem_pct? (padrão: a da config). O imposto vem sempre da config.
  // → { tipo, custo_base, faixas: { minimo, ideal, premium }, detalhes }
  router.post('/precificacao/calcular', auth, async (req, res) => {
    const body = req.body || {};
    if (!TIPOS.includes(body.tipo)) falhar(`Tipo inválido. Use: ${TIPOS.join(', ')}.`);

    const [config, cfm] = await Promise.all([buscarConfig(req.usuarioId), buscarCfm(req.usuarioId)]);
    const margemPct = tem(body, 'margem_pct') ? lerPct(body.margem_pct, 'a margem (%)') : config.margem_pct;
    const imposto = config.imposto_pct / 100;
    const margem = margemPct / 100;
    const ch = custoHora({ cfm, proLabore: config.pro_labore, horasMes: config.horas_mes });

    const detalhes = {
      custo_fixo_mensal: r2(cfm), pro_labore: config.pro_labore, horas_mes: config.horas_mes,
      custo_hora: r2(ch), imposto_pct: config.imposto_pct, margem_pct: margemPct,
    };
    let resultado;

    if (body.tipo === 'hora') {
      resultado = calcularHora({ ch, imposto, margem });
    } else if (body.tipo === 'servico') {
      const horas = lerNumero(body.horas, 'as horas estimadas', { min: 0, max: 10000, aceitaMin: false });
      const extras = tem(body, 'custos_extras') ? lerDinheiro(body.custos_extras, 'os custos extras', { aceitaZero: true }) : 0;
      const doProjeto = body.projeto_id ? await somaVariaveisDoProjeto(String(body.projeto_id), req.usuarioId) : 0;
      const prazoDias = tem(body, 'prazo_dias') && body.prazo_dias !== null
        ? lerNumero(body.prazo_dias, 'o prazo (dias)', { min: 0, max: 3650, inteiro: true }) : null;
      resultado = calcularServico({ ch, horas, custosVariaveis: doProjeto + extras, prazoDias, imposto, margem });
      Object.assign(detalhes, { horas, custos_variaveis_projeto: r2(doProjeto), custos_extras: extras, prazo_dias: prazoDias });
    } else {
      const material = tem(body, 'material') ? lerDinheiro(body.material, 'o custo de material', { aceitaZero: true }) : 0;
      const outros = tem(body, 'outros') ? lerDinheiro(body.outros, 'os outros custos', { aceitaZero: true }) : 0;
      const minutos = tem(body, 'minutos') ? lerNumero(body.minutos, 'os minutos de produção', { min: 0, max: 100000 }) : 0;
      if (material + outros + minutos === 0) falhar('Informe pelo menos o material, outros custos ou o tempo de produção.');
      resultado = calcularProduto({ ch, material, outros, minutos, imposto, margem });
      Object.assign(detalhes, { material, outros, minutos });
    }

    const { custo_base: custoBase, faixas, ...extrasDoCalculo } = resultado;
    res.json({ tipo: body.tipo, custo_base: custoBase, faixas, detalhes: { ...detalhes, ...extrasDoCalculo } });
  });

  router.use(tratarErroValidacao);
  return router;
}
