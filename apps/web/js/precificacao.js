// ============================================================
// Venturi — módulo de Precificação no front
// (custos, calculadora, propostas, funil e a página pública da proposta)
//
// Como as telas funcionam: o render() de cada página em pages.js desenha a
// estrutura com "Carregando..." e o aoAbrir chama uma função daqui, que busca
// os dados na API e preenche. Os botões chamam Precificacao.<função>().
//
// Fica num arquivo separado do app.js para não dar conflito com o resto da equipe.
// Usa do app.js: aviso(), escapeHtml(), openFormModal(), closeFormModal(), ic().
// ============================================================
const Precificacao = (function () {
  const STATUS_NOME = {
    rascunho: 'Rascunho', enviada: 'Enviada', visualizada: 'Visualizada', aceita: 'Aceita', recusada: 'Recusada',
  };

  // ---------- Formatação ----------

  // R$ com centavos: 1234.5 → "R$ 1.234,50"
  function brl(n) {
    return Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  // Número digitado do jeito brasileiro: "30", "30%", "1.234,56", "R$ 90,00", "12.5"
  // Vazio → null. Texto que não é número → NaN.
  function lerNumero(valor) {
    let t = String(valor == null ? '' : valor).replace(/R\$|%|\s/g, '');
    if (!t) return null;
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); // "1.234,56" → "1234.56"
    const n = Number(t);
    return Number.isFinite(n) ? n : NaN;
  }

  // Data para mostrar: "2026-12-11" ou "2026-12-11T15:00:00Z" → "11/12/2026"
  function dataBR(valor) {
    if (!valor) return '';
    const s = String(valor);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { const [a, m, d] = s.split('-'); return `${d}/${m}/${a}`; } // DATE sem fuso
    return new Date(s).toLocaleDateString('pt-BR');
  }

  // Mês atual como "AAAA-MM" (filtros da API)
  function mesAtual() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  // Hoje como "AAAA-MM-DD" (data padrão dos custos variáveis)
  function hoje() {
    const d = new Date();
    return `${mesAtual()}-${String(d.getDate()).padStart(2, '0')}`;
  }

  // Texto do usuário dentro do HTML: sempre escapado
  const esc = (s) => escapeHtml(s == null ? '' : String(s));
  const el = (id) => document.getElementById(id);

  function badgeStatus(status) {
    return `<span class="badge" style="background:${PROPOSTA_COLORS[status]};color:#fff;">${STATUS_NOME[status] || esc(status)}</span>`;
  }

  // Coloca HTML num elemento, se a pessoa ainda estiver na tela, e troca os ícones
  function preencher(id, html) {
    const alvo = el(id);
    if (!alvo) return false;
    alvo.innerHTML = html;
    if (window.lucide) lucide.createIcons();
    return true;
  }

  // Mensagem de erro no lugar do conteúdo (ex.: API fora do ar)
  function erroNaTela(id, e) {
    preencher(id, `<div class="card" style="border-color:var(--color-semantic-status-error);"><span class="t-caption">${esc(e.message)}</span></div>`);
  }

  return {
    // utilitários (usados também pelas telas em pages.js)
    brl, lerNumero, dataBR, mesAtual, hoje, esc, el, badgeStatus, preencher, erroNaTela, STATUS_NOME,
  };
})();
