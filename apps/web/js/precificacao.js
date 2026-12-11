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
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); // "1.500" → "1500" (ponto de milhar)
    const n = Number(t);
    return Number.isFinite(n) ? n : NaN;
  }

  // Número para um campo de texto: 1234.5 → "1.234,50" (vazio se não tiver valor)
  function numeroCampo(n) {
    return n == null || n === '' ? '' : Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
    const alvo = el(id);
    if (!alvo) return;
    const msg = `<span class="t-caption" style="color:var(--color-semantic-status-error);">${esc(e.message)}</span>`;
    // Dentro de tabela o erro vai numa linha; fora, num cartão
    preencher(id, alvo.tagName === 'TBODY' ? `<tr><td colspan="9">${msg}</td></tr>`
      : `<div class="card" style="border-color:var(--color-semantic-status-error);">${msg}</div>`);
  }

  // Mostra o erro da API num aviso. Devolve false para o pop-up continuar aberto.
  function avisarErro(e) {
    aviso(e.message);
    return false;
  }

  // ============================================================
  // CUSTOS (/precificacao/custos)
  // ============================================================
  const PERIODICIDADE_NOME = { mensal: 'Mensal', anual: 'Anual', unico: 'Único' };
  const CATEGORIAS = ['Ferramentas', 'Infra', 'Serviços', 'Marketing', 'Outro'];
  const custos = { fixos: [], variaveis: [], projetos: [], totalMensal: 0 };

  async function abrirCustos() {
    const campoMes = el('custos-var-mes');
    if (campoMes && !campoMes.value) campoMes.value = mesAtual();
    try {
      const [fixos, projetos] = await Promise.all([
        VenturiAPI.api('/custos-fixos'),
        VenturiAPI.api('/projetos').catch(() => ({ projetos: [] })), // sem projetos, o custo fica "sem projeto"
      ]);
      custos.fixos = fixos.custos;
      custos.totalMensal = fixos.total_mensal;
      custos.projetos = projetos.projetos;
      desenharCustosFixos();
      await carregarVariaveis();
    } catch (e) {
      erroNaTela('custos-fixos-lista', e);
    }
  }

  async function carregarVariaveis() {
    const mes = (el('custos-var-mes') && el('custos-var-mes').value) || mesAtual();
    try {
      const r = await VenturiAPI.api('/custos-variaveis?mes=' + encodeURIComponent(mes));
      custos.variaveis = r.custos;
      desenharCustosVariaveis(r.total);
    } catch (e) {
      erroNaTela('custos-var-lista', e);
    }
  }

  function botoesLinha(tipo, c) {
    return `<td class="text-secondary hide-app" style="white-space:nowrap;">
      <button type="button" class="table-icon-btn" onclick="Precificacao.editarCusto('${tipo}', ${Number(c.id)})" aria-label="Editar ${esc(c.descricao)}">${ic('pencil', { size: 14 })}</button>
      <button type="button" class="table-icon-btn" onclick="Precificacao.excluirCusto('${tipo}', ${Number(c.id)})" aria-label="Excluir ${esc(c.descricao)}">${ic('trash-2', { size: 14 })}</button>
    </td>`;
  }

  function desenharCustosFixos() {
    preencher('custos-total-fixo', brl(custos.totalMensal));
    preencher('custos-fixos-lista', custos.fixos.length ? custos.fixos.map((c) => `
      <tr><td>${esc(c.descricao)}</td><td>${c.categoria ? `<span class="chip">${esc(c.categoria)}</span>` : ''}</td>
        <td>${PERIODICIDADE_NOME[c.periodicidade] || esc(c.periodicidade)}</td><td class="mono">${brl(c.valor)}</td>
        <td class="mono">${brl(c.valor_mensal)}</td>${botoesLinha('fixo', c)}</tr>`).join('')
      : '<tr><td colspan="6" class="text-secondary">Nenhum custo fixo cadastrado ainda.</td></tr>');
  }

  function desenharCustosVariaveis(total) {
    preencher('custos-total-variavel', brl(total));
    preencher('custos-var-lista', custos.variaveis.length ? custos.variaveis.map((c) => `
      <tr><td>${esc(c.descricao)}</td><td>${c.projeto_titulo ? esc(c.projeto_titulo) : '<span class="text-secondary">Sem projeto</span>'}</td>
        <td>${dataBR(c.data)}</td><td class="mono">${brl(c.valor)}</td>${botoesLinha('variavel', c)}</tr>`).join('')
      : '<tr><td colspan="5" class="text-secondary">Nenhum custo variável neste mês.</td></tr>');
  }

  function formCustoFixo(c) {
    c = c || {};
    const opcoes = (lista, atual, nomes) => lista.map((v) => `<option value="${esc(v)}"${v === atual ? ' selected' : ''}>${esc(nomes ? nomes[v] : v)}</option>`).join('');
    const categorias = c.categoria && !CATEGORIAS.includes(c.categoria) ? [c.categoria, ...CATEGORIAS] : CATEGORIAS;
    return `
      <label class="field"><span class="field-label">Descrição</span><input class="input" id="custo-desc" maxlength="120" value="${esc(c.descricao)}" placeholder="Ex.: Assinatura de software"></label>
      <div class="row" style="gap:var(--spacing-3);">
        <label class="field" style="flex:1;"><span class="field-label">Categoria</span><select class="input" id="custo-categoria">${opcoes(categorias, c.categoria || 'Ferramentas')}</select></label>
        <label class="field" style="flex:1;"><span class="field-label">Recorrência</span><select class="input" id="custo-periodicidade">${opcoes(Object.keys(PERIODICIDADE_NOME), c.periodicidade || 'mensal', PERIODICIDADE_NOME)}</select></label>
      </div>
      <label class="field"><span class="field-label">Valor (R$)</span><input class="input" inputmode="decimal" id="custo-valor" value="${numeroCampo(c.valor)}" placeholder="0,00"></label>
      <p class="t-caption text-secondary">Anual e único entram na calculadora divididos por 12.</p>`;
  }

  function formCustoVariavel(c) {
    c = c || {};
    const projetos = custos.projetos.map((p) => `<option value="${esc(p.id)}"${p.id === c.projeto_id ? ' selected' : ''}>${esc(p.titulo)}</option>`).join('');
    return `
      <label class="field"><span class="field-label">Descrição</span><input class="input" id="custo-desc" maxlength="120" value="${esc(c.descricao)}" placeholder="Ex.: Banco de imagens"></label>
      <label class="field"><span class="field-label">Projeto vinculado</span><select class="input" id="custo-projeto"><option value="">Sem projeto</option>${projetos}</select></label>
      <div class="row" style="gap:var(--spacing-3);">
        <label class="field" style="flex:1;"><span class="field-label">Data</span><input class="input" type="date" id="custo-data" value="${esc(c.data || hoje())}"></label>
        <label class="field" style="flex:1;"><span class="field-label">Valor (R$)</span><input class="input" inputmode="decimal" id="custo-valor" value="${numeroCampo(c.valor)}" placeholder="0,00"></label>
      </div>`;
  }

  // Lê o pop-up. A API confere tudo de novo e responde com a mensagem em português.
  function lerFormCusto(tipo) {
    const dados = { descricao: el('custo-desc').value.trim(), valor: lerNumero(el('custo-valor').value) };
    if (tipo === 'fixo') {
      dados.categoria = el('custo-categoria').value;
      dados.periodicidade = el('custo-periodicidade').value;
    } else {
      dados.data = el('custo-data').value;
      dados.projeto_id = el('custo-projeto').value || null;
    }
    return dados;
  }

  const ROTA_CUSTO = { fixo: '/custos-fixos', variavel: '/custos-variaveis' };

  function novoCusto(tipo) {
    const fixo = tipo === 'fixo';
    openFormModal(fixo ? 'Novo custo fixo' : 'Novo custo variável', fixo ? formCustoFixo() : formCustoVariavel(),
      'Adicionar custo', 'wallet',
      fixo ? 'Um gasto que se repete, como ferramentas ou contador.' : 'Um gasto que muda de projeto para projeto, como material ou banco de imagens.',
      () => salvarCusto(tipo, null));
  }

  function editarCusto(tipo, id) {
    const lista = tipo === 'fixo' ? custos.fixos : custos.variaveis;
    const c = lista.find((x) => x.id === id);
    if (!c) return;
    openFormModal(tipo === 'fixo' ? 'Editar custo fixo' : 'Editar custo variável',
      tipo === 'fixo' ? formCustoFixo(c) : formCustoVariavel(c), 'Salvar alterações', 'pencil', '', () => salvarCusto(tipo, id));
  }

  async function salvarCusto(tipo, id) {
    try {
      const corpo = lerFormCusto(tipo);
      if (id) await VenturiAPI.api(`${ROTA_CUSTO[tipo]}/${id}`, { metodo: 'PATCH', corpo });
      else await VenturiAPI.api(ROTA_CUSTO[tipo], { metodo: 'POST', corpo });
      aviso(id ? 'Custo atualizado' : 'Custo adicionado');
      abrirCustos();
      return true;
    } catch (e) {
      return avisarErro(e);
    }
  }

  async function excluirCusto(tipo, id) {
    const c = (tipo === 'fixo' ? custos.fixos : custos.variaveis).find((x) => x.id === id);
    if (!c || !confirm(`Excluir o custo "${c.descricao}"?`)) return;
    try {
      await VenturiAPI.api(`${ROTA_CUSTO[tipo]}/${id}`, { metodo: 'DELETE' });
      aviso('Custo excluído');
      abrirCustos();
    } catch (e) {
      avisarErro(e);
    }
  }

  // ============================================================
  // CALCULADORA (/precificacao/calculadora)
  // ============================================================
  const NOME_ITEM = { hora: 'Hora de trabalho', servico: 'Serviço', produto: 'Produto (unidade)' };
  const calc = { resumo: null, ultimo: {} };
  // Item que a calculadora manda para a proposta (lido pelo funil e pelo editor)
  const CHAVE_ITEM = 'venturi-item-proposta';

  async function abrirCalculadora() {
    calc.ultimo = {};
    try {
      const [resumo, projetos] = await Promise.all([
        VenturiAPI.api('/precificacao/resumo'),
        VenturiAPI.api('/projetos').catch(() => ({ projetos: [] })),
      ]);
      calc.resumo = resumo;
      mostrarResumo(true);
      const select = el('calc-servico-projeto');
      if (select) {
        select.innerHTML = '<option value="">Nenhum</option>' +
          projetos.projetos.map((p) => `<option value="${esc(p.id)}">${esc(p.titulo)}</option>`).join('');
      }
    } catch (e) {
      aviso(e.message);
    }
  }

  // Preenche os campos "(auto)" e a configuração. Na primeira vez, põe a margem padrão nas abas.
  function mostrarResumo(primeiraVez) {
    const r = calc.resumo;
    if (!el('calc-auto-cfm')) return; // a pessoa já saiu da tela
    el('calc-auto-cfm').value = brl(r.custo_fixo_mensal);
    el('calc-auto-ch').value = brl(r.custo_hora) + '/h';
    el('calc-auto-ch-servico').value = brl(r.custo_hora) + '/h';
    el('config-pro-labore').value = numeroCampo(r.config.pro_labore);
    el('config-horas').value = r.config.horas_mes;
    el('config-imposto').value = String(r.config.imposto_pct).replace('.', ',');
    el('config-margem').value = String(r.config.margem_pct).replace('.', ',');
    if (primeiraVez) {
      document.querySelectorAll('.calc-margem').forEach((campo) => { if (!campo.value) campo.value = el('config-margem').value; });
    }
  }

  async function salvarConfig() {
    try {
      await VenturiAPI.api('/precificacao/config', {
        metodo: 'PUT',
        corpo: {
          pro_labore: lerNumero(el('config-pro-labore').value),
          horas_mes: lerNumero(el('config-horas').value),
          imposto_pct: lerNumero(el('config-imposto').value),
          margem_pct: lerNumero(el('config-margem').value),
        },
      });
      calc.resumo = await VenturiAPI.api('/precificacao/resumo');
      mostrarResumo(false);
      aviso('Configuração salva');
    } catch (e) {
      avisarErro(e);
    }
  }

  // Campo opcional: vazio não vai para a API
  function campoOpcional(corpo, nome, id) {
    const v = lerNumero(el(id).value);
    if (v !== null) corpo[nome] = v;
  }

  async function calcular(tipo) {
    const corpo = { tipo };
    campoOpcional(corpo, 'margem_pct', `calc-${tipo}-margem`);
    if (tipo === 'servico') {
      corpo.horas = lerNumero(el('calc-servico-horas').value);
      if (el('calc-servico-projeto').value) corpo.projeto_id = el('calc-servico-projeto').value;
      campoOpcional(corpo, 'custos_extras', 'calc-servico-extras');
      campoOpcional(corpo, 'prazo_dias', 'calc-servico-prazo');
    } else if (tipo === 'produto') {
      campoOpcional(corpo, 'material', 'calc-produto-material');
      campoOpcional(corpo, 'outros', 'calc-produto-outros');
      campoOpcional(corpo, 'minutos', 'calc-produto-minutos');
    }
    try {
      const r = await VenturiAPI.api('/precificacao/calcular', { metodo: 'POST', corpo });
      calc.ultimo[tipo] = r;
      mostrarFaixas(tipo, r);
    } catch (e) {
      avisarErro(e);
    }
  }

  function mostrarFaixas(tipo, r) {
    const sufixo = tipo === 'hora' ? '/h' : '';
    el(`calc-${tipo}-tier-min`).textContent = brl(r.faixas.minimo) + sufixo;
    el(`calc-${tipo}-tier-ideal`).textContent = brl(r.faixas.ideal) + sufixo;
    el(`calc-${tipo}-tier-premium`).textContent = brl(r.faixas.premium) + sufixo;
    const d = r.detalhes;
    let info = `Custo base: ${brl(r.custo_base)}${sufixo} · imposto ${d.imposto_pct}% · margem ${d.margem_pct}%`;
    if (tipo === 'servico' && d.custos_variaveis_projeto) info += ` · custos do projeto: ${brl(d.custos_variaveis_projeto)}`;
    if (tipo === 'servico' && d.urgente) info += ' · prazo curto: +15% no ideal e no premium';
    if (tipo === 'produto') info += ` · mão de obra: ${brl(d.mao_de_obra)}`;
    el(`calc-${tipo}-info`).textContent = info;
    el(`calc-${tipo}-usar`).hidden = false;
  }

  // Leva o preço Ideal como item de proposta: guarda o item e abre o funil, que cria a proposta com ele
  function usarNaProposta(tipo) {
    const r = calc.ultimo[tipo];
    if (!r) return;
    sessionStorage.setItem(CHAVE_ITEM, JSON.stringify({ descricao: NOME_ITEM[tipo], quantidade: 1, valor_unitario: r.faixas.ideal }));
    location.hash = '#/precificacao/propostas?usar=1';
  }

  return {
    // calculadora
    abrirCalculadora, salvarConfig, calcular, usarNaProposta,
    // custos
    abrirCustos, carregarVariaveis, novoCusto, editarCusto, excluirCusto,
    // utilitários (usados também pelas telas em pages.js)
    brl, lerNumero, numeroCampo, dataBR, mesAtual, hoje, esc, el, badgeStatus, preencher, erroNaTela, STATUS_NOME,
  };
})();
