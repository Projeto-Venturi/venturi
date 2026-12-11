// Limites de cada plano, num lugar só. Decidido pela equipe em 09/12/2026.
// null = ilimitado.
//
// Free (R$ 0): 3 projetos ativos, 5 propostas por mês, IA 20 mensagens/dia, PDF com "feito com Venturi".
// Pro (R$ 29,90/mês ou R$ 299/ano): projetos e propostas ilimitados, funil, PDF sem marca, IA 60/dia.
// Não existe plano Business (o ENUM do banco tem, mas fica sem uso: quem tiver vale como Pro).
export const LIMITES = {
  free: { projetosAtivos: 3, propostasPorMes: 5, iaPorDia: 20, pdfSemMarca: false, funil: false },
  pro: { projetosAtivos: null, propostasPorMes: null, iaPorDia: 60, pdfSemMarca: true, funil: true },
};

export function limitesDoPlano(plano) {
  if (plano === 'pro' || plano === 'business') return LIMITES.pro;
  return LIMITES.free;
}

// Projetos "ativos" para o limite = status ativo ou pausado.
// Concluídos e arquivados não contam.
const STATUS_QUE_CONTAM = ['ativo', 'pausado'];

// Erro de limite do plano: vira resposta 403 com codigo "limite_plano" (ver app.js).
export class ErroLimite extends Error {}

// Quanto o usuário já usou de cada coisa.
export async function contarUso(db, usuarioId) {
  const [[{ projetos }]] = await db.query(
    'SELECT COUNT(*) AS projetos FROM projetos WHERE usuario_id = ? AND status IN (?)',
    [usuarioId, STATUS_QUE_CONTAM],
  );
  const [[{ propostas }]] = await db.query(
    "SELECT COUNT(*) AS propostas FROM propostas WHERE usuario_id = ? AND created_at >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')",
    [usuarioId],
  );
  const [ia] = await db.query(
    'SELECT requisicoes FROM ia_uso_diario WHERE usuario_id = ? AND data = CURRENT_DATE',
    [usuarioId],
  );
  return {
    projetosAtivos: Number(projetos),
    propostasNoMes: Number(propostas),
    iaHoje: ia[0]?.requisicoes ?? 0,
  };
}

// Chame ANTES de criar alguma coisa que tem limite. Se passou do limite, lança ErroLimite
// (a API responde 403 sozinha). Se não, não faz nada.
//
//   await verificarLimite(pool, req.usuarioId, 'projeto');   // antes de criar/reativar projeto
//   await verificarLimite(pool, req.usuarioId, 'proposta');  // antes de criar proposta
export async function verificarLimite(db, usuarioId, recurso) {
  const [[usuario]] = await db.query('SELECT plano FROM usuarios WHERE id = ?', [usuarioId]);
  const limites = limitesDoPlano(usuario?.plano);
  const uso = await contarUso(db, usuarioId);

  if (recurso === 'projeto') {
    if (limites.projetosAtivos !== null && uso.projetosAtivos >= limites.projetosAtivos) {
      throw new ErroLimite(
        `O plano Free permite ${limites.projetosAtivos} projetos ativos. Conclua ou arquive um projeto, ou assine o Pro.`,
      );
    }
  } else if (recurso === 'proposta') {
    if (limites.propostasPorMes !== null && uso.propostasNoMes >= limites.propostasPorMes) {
      throw new ErroLimite(
        `O plano Free permite ${limites.propostasPorMes} propostas por mês. Assine o Pro para criar mais.`,
      );
    }
  } else {
    throw new Error(`verificarLimite: recurso desconhecido "${recurso}"`);
  }
}
