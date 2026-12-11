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

  // Data para mostrar: "2026-12-11" ou "2026-12-11 15:00:00" → "11/12/2026"
  function dataBR(valor) {
    if (!valor) return '';
    const s = String(valor);
    // A API devolve as datas como texto no fuso do banco ("2026-12-26" ou "2026-12-26 14:14:38").
    // Lê o dia direto do texto: new Date() converteria fuso (e o Safari não entende o espaço).
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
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

  // ============================================================
  // FUNIL DE PROPOSTAS (/precificacao/propostas)
  // ============================================================
  const STATUS_ORDEM = ['rascunho', 'enviada', 'visualizada', 'aceita', 'recusada'];
  // Para onde a usuária pode mudar o status (a API confere de novo).
  // "visualizada" não entra: quem marca é a página pública quando o cliente abre o link.
  const PROXIMOS_STATUS = {
    rascunho: ['enviada'],
    enviada: ['aceita', 'recusada', 'rascunho'],
    visualizada: ['aceita', 'recusada', 'rascunho'],
    aceita: [],
    recusada: [],
  };
  let propostas = [];
  let esperaCliente = null;

  function abrirFunil() {
    const mes = el('funil-mes');
    if (mes && !mes.value && !mes.dataset.todos) mes.value = mesAtual();
    carregarFunil();
    // Veio do "Usar na proposta" da calculadora: já abre a criação com o item
    if (location.hash.includes('usar=1') && sessionStorage.getItem(CHAVE_ITEM)) novaProposta();
  }

  function filtrosFunil() {
    const q = new URLSearchParams();
    const mes = el('funil-mes') && el('funil-mes').value;
    const cliente = el('funil-cliente') && el('funil-cliente').value.trim();
    if (mes) q.set('mes', mes);
    if (cliente) q.set('cliente', cliente);
    const t = q.toString();
    return t ? '?' + t : '';
  }

  async function carregarFunil() {
    const filtros = filtrosFunil();
    try {
      const r = await VenturiAPI.api('/propostas' + filtros);
      propostas = r.propostas;
      desenharFunil();
    } catch (e) {
      erroNaTela('funil-kanban', e);
      erroNaTela('funil-lista-app', e);
      return;
    }
    // Taxa de conversão: só no plano Pro (no Free a API responde 403 limite_plano)
    try {
      const f = await VenturiAPI.api('/propostas/funil' + filtros);
      preencher('funil-taxa', 'Taxa de conversão: ' + (f.taxa_conversao === null ? '-' : String(f.taxa_conversao).replace('.', ',') + '%') +
        ' <span class="text-secondary">(aceitas ÷ decididas)</span>');
    } catch (e) {
      preencher('funil-taxa', e.codigo === 'limite_plano'
        ? 'Taxa de conversão: <a href="#/configuracoes?assinar=1">disponível no plano Pro</a>' : esc(e.message));
    }
  }

  function todosOsMeses() {
    const mes = el('funil-mes');
    mes.value = '';
    mes.dataset.todos = '1';
    carregarFunil();
  }

  // Espera a pessoa parar de digitar para não chamar a API a cada letra
  function filtrarCliente() {
    clearTimeout(esperaCliente);
    esperaCliente = setTimeout(carregarFunil, 350);
  }

  function desenharFunil() {
    const porStatus = Object.fromEntries(STATUS_ORDEM.map((s) => [s, propostas.filter((p) => p.status === s)]));
    const soma = (lista) => lista.reduce((t, p) => t + p.valor_total, 0);
    const vazio = '<div class="kanban-add">Nenhuma proposta</div>';
    preencher('funil-kanban', STATUS_ORDEM.map((s) => `
      <div class="kanban-col">
        <div class="kanban-col-head"><span class="kanban-dot" style="background:${PROPOSTA_COLORS[s]}"></span><span class="t-label">${STATUS_NOME[s]}</span><span class="text-secondary t-caption">${porStatus[s].length}</span></div>
        <div class="t-caption text-secondary mono" style="padding:0 var(--spacing-1);">${brl(soma(porStatus[s]))}</div>
        ${porStatus[s].map((p) => `
          <a class="kanban-card" href="#/precificacao/propostas/${encodeURIComponent(p.id)}">
            <div>${esc(p.cliente_nome)}</div>
            <div class="t-caption text-secondary">${esc(p.titulo)}</div>
            <div class="row" style="justify-content:space-between; color:var(--color-text-secondary-auto); font-size:12px;"><span class="mono">${brl(p.valor_total)}</span><span>${dataBR(p.created_at)}</span></div>
          </a>`).join('') || vazio}
      </div>`).join(''));

    preencher('funil-lista-app', propostas.length ? propostas.map((p) => `
      <div class="card app-list-item">
        <a class="app-list-text" href="#/precificacao/propostas/${encodeURIComponent(p.id)}"><div>${esc(p.cliente_nome)}</div><div class="t-caption text-secondary mono">${brl(p.valor_total)}</div></a>
        <select class="input" aria-label="Status da proposta de ${esc(p.cliente_nome)}" onchange="Precificacao.mudarStatus('${esc(p.id)}', this.value, this)"${PROXIMOS_STATUS[p.status].length ? '' : ' disabled'}>
          ${[p.status, ...PROXIMOS_STATUS[p.status]].map((s) => `<option value="${s}"${s === p.status ? ' selected' : ''}>${STATUS_NOME[s]}</option>`).join('')}
        </select>
      </div>`).join('') : '<p class="text-secondary">Nenhuma proposta neste período.</p>');
  }

  // Muda o status (select da versão app e botões do editor). Se a API recusar, volta o select.
  async function mudarStatus(id, novo, select) {
    try {
      const r = await VenturiAPI.api(`/propostas/${encodeURIComponent(id)}/status`, { metodo: 'PATCH', corpo: { status: novo } });
      aviso('Status: ' + STATUS_NOME[r.proposta.status]);
      if (select) carregarFunil();
      return r.proposta;
    } catch (e) {
      avisarErro(e);
      if (select) carregarFunil();
      return null;
    }
  }

  function itemPendente() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_ITEM)); } catch (e) { return null; }
  }

  function novaProposta() {
    const item = itemPendente();
    openFormModal('Nova proposta', `
      <label class="field"><span class="field-label">Cliente</span><input class="input" id="nova-cliente" maxlength="120" placeholder="Nome do cliente ou empresa"></label>
      <label class="field"><span class="field-label">E-mail do cliente (opcional)</span><input class="input" type="email" id="nova-email" maxlength="150" placeholder="cliente@email.com"></label>
      <label class="field"><span class="field-label">Título</span><input class="input" id="nova-titulo" maxlength="200" placeholder="Ex.: Identidade visual completa"></label>
      ${item ? `<p class="t-caption text-secondary">Vai entrar o item da calculadora: <b>${esc(item.descricao)}</b>, ${brl(item.valor_unitario)}.</p>` : ''}`,
    'Criar proposta', 'file-text', 'Ela começa como rascunho. Depois você adiciona os itens e envia.', criarProposta);
  }

  async function criarProposta() {
    const item = itemPendente();
    const corpo = {
      cliente_nome: el('nova-cliente').value.trim(),
      titulo: el('nova-titulo').value.trim(),
      itens: item ? [item] : [],
    };
    const email = el('nova-email').value.trim();
    if (email) corpo.cliente_email = email;
    try {
      const r = await VenturiAPI.api('/propostas', { metodo: 'POST', corpo });
      sessionStorage.removeItem(CHAVE_ITEM);
      location.hash = '#/precificacao/propostas/' + encodeURIComponent(r.proposta.id);
      return true;
    } catch (e) {
      return avisarErro(e); // ex.: limite de 5 propostas por mês no Free
    }
  }

  // ============================================================
  // DOCUMENTO DA PROPOSTA (o mesmo HTML no preview do editor, na página pública e no PDF)
  // p: { titulo, cliente_nome, profissional_nome, data, valida_ate, validade_dias, texto_intro, itens, valor_total,
  //      status, aceita_em, recusada_em, marca_venturi }
  // ============================================================
  function htmlProposta(p) {
    const linhas = (p.itens || []).map((it) => `
      <tr><td>${esc(it.descricao)}</td><td class="mono">${String(it.quantidade).replace('.', ',')}</td>
        <td class="mono">${brl(it.valor_unitario)}</td><td class="mono">${brl(it.valor_total)}</td></tr>`).join('');
    let situacao = '';
    const faixa = (cor, texto) => `<div class="proposta-situacao" style="border-left:4px solid ${cor}; padding:var(--spacing-2) var(--spacing-3); font-weight:var(--typography-weight-semibold);">${texto}</div>`;
    if (p.status === 'aceita') situacao = faixa(PROPOSTA_COLORS.aceita, `Aceita em ${dataBR(p.aceita_em)}`);
    if (p.status === 'recusada') situacao = faixa(PROPOSTA_COLORS.recusada, `Recusada em ${dataBR(p.recusada_em)}`);
    return `
    <article class="proposta-pdf">
      <header class="row" style="justify-content:space-between; align-items:flex-start; gap:var(--spacing-4); margin-bottom:var(--spacing-5);">
        <div class="row" style="gap:12px;"><div class="avatar avatar-md">${esc(iniciais(p.profissional_nome))}</div>
          <div><div class="t-h4">${esc(p.profissional_nome)}</div><div class="t-caption text-secondary">Proposta comercial</div></div></div>
        <div class="t-caption text-secondary" style="text-align:right;">
          ${p.data ? `Data: ${dataBR(p.data)}<br>` : ''}${p.valida_ate ? `Válida até: ${dataBR(p.valida_ate)}` : ''}
        </div>
      </header>
      <div class="t-h3" style="margin-bottom:var(--spacing-2);">${esc(p.titulo)}</div>
      <div class="text-secondary" style="margin-bottom:var(--spacing-4);">Para: <b>${esc(p.cliente_nome)}</b></div>
      ${p.texto_intro ? `<p style="white-space:pre-line; margin-bottom:var(--spacing-4);">${esc(p.texto_intro)}</p>` : ''}
      <div class="table-wrap" style="margin-bottom:var(--spacing-4);"><table class="grid">
        <thead><tr><th>Item</th><th>Qtd</th><th>Valor unitário</th><th>Total</th></tr></thead>
        <tbody>${linhas || '<tr><td colspan="4" class="text-secondary">Nenhum item ainda.</td></tr>'}</tbody>
      </table></div>
      <div class="row" style="justify-content:flex-end; gap:var(--spacing-3); align-items:baseline; margin-bottom:var(--spacing-3);">
        <span class="text-secondary">Valor total</span><span class="t-h3 proposta-total">${brl(p.valor_total)}</span>
      </div>
      ${p.validade_dias ? `<div class="t-caption text-secondary" style="margin-bottom:var(--spacing-3);"><b>Condições:</b> proposta válida por ${Number(p.validade_dias)} dias a partir do envio${p.valida_ate ? ` (até ${dataBR(p.valida_ate)})` : ''}. Os valores estão em reais.</div>` : ''}
      ${situacao}
      ${p.marca_venturi ? '<p class="t-caption text-secondary" style="text-align:center; margin-top:var(--spacing-5);">Feito com <b>Venturi</b></p>' : ''}
    </article>`;
  }

  // ============================================================
  // EDITOR DE PROPOSTA (/precificacao/propostas/:id)
  // ============================================================
  const ACAO_STATUS = {
    enviada: 'Marcar como enviada', aceita: 'Marcar como aceita', recusada: 'Marcar como recusada', rascunho: 'Voltar para rascunho',
  };
  const ed = { proposta: null, itens: [] };

  const linkPublico = (p) => location.origin + location.pathname + '#/proposta/' + p.token_publico;
  const podeEditar = () => ed.proposta && !['aceita', 'recusada'].includes(ed.proposta.status);

  async function abrirEditor(id) {
    try {
      const r = await VenturiAPI.api('/propostas/' + encodeURIComponent(id));
      mostrarEditor(r.proposta);
    } catch (e) {
      erroNaTela('ed-conteudo', e);
    }
  }

  function mostrarEditor(p) {
    ed.proposta = p;
    // os itens ficam como texto enquanto a pessoa edita ("1,5", "1.200,00")
    ed.itens = p.itens.map((it) => ({ descricao: it.descricao, quantidade: String(it.quantidade).replace('.', ','), valor_unitario: numeroCampo(it.valor_unitario) }));
    const editavel = podeEditar();
    const bloqueio = editavel ? '' : ' disabled';
    const item = editavel ? itemPendente() : null;
    const botoesStatus = p.proximos_status.map((s) =>
      `<button type="button" class="btn btn-ghost btn-sm" onclick="Precificacao.mudarStatusEditor('${s}')">${ACAO_STATUS[s]}</button>`).join('');

    let avisoTopo = '';
    // Enviada ou visualizada ainda pode ser editada, e o cliente vê a mudança no mesmo link
    if (['enviada', 'visualizada'].includes(p.status)) {
      avisoTopo = `Esta proposta já foi ${p.status === 'visualizada' ? 'vista pelo cliente' : 'enviada'}. ` +
        'O que você salvar aparece na hora no mesmo link.' +
        (p.vencida ? `<br>Ela venceu em ${dataBR(p.valida_ate)}: o cliente não consegue mais aceitar. Volte para rascunho e envie de novo.` : '');
    }
    if (p.status === 'aceita') avisoTopo = `Proposta aceita em ${dataBR(p.aceita_em)}. Ela não pode mais ser editada.`;
    if (p.status === 'recusada') {
      avisoTopo = `Proposta recusada em ${dataBR(p.recusada_em)}. Ela não pode mais ser editada.` +
        (p.motivo_recusa ? `<br>Motivo do cliente: "${esc(p.motivo_recusa)}"` : '');
    }

    preencher('ed-conteudo', `
    <div class="page-header">
      <div><div class="t-h3"><span class="hide-app">Editor de Proposta</span><span class="only-app">Proposta</span></div>
        <div class="page-sub row" style="gap:8px;">${esc(p.cliente_nome)} ${badgeStatus(p.status)}</div></div>
      <div class="row" style="gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn btn-ghost hide-app" onclick="Precificacao.imprimirEditor()">${ic('download', { size: 16 })} PDF</button>
        <button type="button" class="btn btn-secondary" onclick="Precificacao.enviarPorEmail()">${ic('mail', { size: 16 })} <span class="hide-app">Enviar por e-mail</span><span class="only-app">E-mail</span></button>
        <button type="button" class="btn btn-primary" onclick="Precificacao.copiarLink()">${ic('link', { size: 16 })} <span class="hide-app">Copiar link público</span><span class="only-app">Compartilhar link</span></button>
      </div>
    </div>
    ${avisoTopo ? `<div class="card" style="background:var(--color-info-bg-auto); border-color:transparent; margin-bottom:var(--spacing-4);"><span class="t-caption">${avisoTopo}</span></div>` : ''}
    ${item ? `<div class="card" id="ed-item-calc" style="background:var(--color-info-bg-auto); border-color:transparent; margin-bottom:var(--spacing-4);">
      <div class="row" style="justify-content:space-between; gap:8px; flex-wrap:wrap;"><span class="t-caption">Item vindo da calculadora: <b>${esc(item.descricao)}</b>, ${brl(item.valor_unitario)}</span>
      <button type="button" class="btn btn-secondary btn-sm" onclick="Precificacao.adicionarItemCalculadora()">Adicionar à proposta</button></div></div>` : ''}
    <div class="row" style="gap:var(--spacing-6); align-items:flex-start; flex-wrap:wrap;">
      <form class="stack" style="flex:3; min-width:340px; gap:var(--spacing-4);" onsubmit="event.preventDefault(); Precificacao.salvarProposta()" oninput="Precificacao.atualizarPreview()">
        <div class="card">
          <div class="card-title">Dados do cliente</div>
          <label class="field"><span class="field-label">Nome</span><input class="input" id="ed-cliente" maxlength="120" value="${esc(p.cliente_nome)}"${bloqueio}></label>
          <label class="field"><span class="field-label">E-mail</span><input class="input" type="email" id="ed-email" maxlength="150" value="${esc(p.cliente_email)}" placeholder="cliente@email.com"${bloqueio}></label>
        </div>
        <div class="card">
          <div class="card-title">Proposta</div>
          <label class="field"><span class="field-label">Título</span><input class="input" id="ed-titulo" maxlength="200" value="${esc(p.titulo)}"${bloqueio}></label>
          <label class="field"><span class="field-label">Validade (dias, contados do envio)</span><input class="input" inputmode="numeric" id="ed-validade" value="${p.validade_dias}"${bloqueio}></label>
        </div>
        <div class="card">
          <div class="card-title">Itens da proposta</div>
          <div class="table-wrap"><table class="grid ed-itens-tabela" style="table-layout:fixed; min-width:520px;">
            <colgroup><col><col style="width:72px;"><col style="width:120px;"><col style="width:112px;">${editavel ? '<col style="width:48px;">' : ''}</colgroup>
            <thead><tr><th>Descrição</th><th>Qtd</th><th>Valor unit.</th><th>Total</th>${editavel ? '<th></th>' : ''}</tr></thead>
            <tbody id="ed-itens"></tbody>
          </table></div>
          <div class="row" style="justify-content:space-between; margin-top:var(--spacing-3);">
            ${editavel ? `<button type="button" class="btn btn-ghost btn-sm" onclick="Precificacao.adicionarItem()">+ Adicionar item</button>` : '<span></span>'}
            <span>Total: <b class="mono" id="ed-total"></b></span>
          </div>
        </div>
        <div class="card">
          <div class="row" style="justify-content:space-between;"><div class="card-title" id="texto-apresentacao-label">Texto de apresentação</div>${editavel ? `<button type="button" class="btn btn-accent btn-sm" onclick="Venturi.gerarTextoProposta(this); Precificacao.atualizarPreview()">${ic('sparkles', { size: 14 })} Gerar com IA</button>` : ''}</div>
          <textarea class="input" rows="5" style="width:100%;" id="ed-intro" maxlength="5000" aria-labelledby="texto-apresentacao-label"${bloqueio}>${esc(p.texto_intro)}</textarea>
        </div>
        ${p.status !== 'rascunho' ? `<div class="card">
          <div class="card-title">Link público</div>
          <input class="input mono" style="width:100%;" id="ed-link" readonly value="${esc(linkPublico(p))}" onclick="this.select()">
          <div class="row" style="gap:8px; margin-top:var(--spacing-3); flex-wrap:wrap;">
            <button type="button" class="btn btn-ghost btn-sm" onclick="Precificacao.copiarLink()">${ic('copy', { size: 14 })} Copiar</button>
            <button type="button" class="btn btn-ghost btn-sm" onclick="Precificacao.novoLink()">${ic('refresh-cw', { size: 14 })} Gerar outro link</button>
          </div>
          <p class="t-caption text-secondary" style="margin-top:var(--spacing-2);">O cliente abre sem login. Gerar outro link desativa o anterior.</p>
        </div>` : ''}
        <div class="row" style="gap:8px; flex-wrap:wrap;">
          ${editavel ? '<button type="submit" class="btn btn-primary">Salvar</button>' : ''}
          ${botoesStatus}
          ${p.status === 'rascunho' ? `<button type="button" class="btn btn-ghost btn-sm" style="margin-left:auto;" onclick="Precificacao.excluirProposta()">${ic('trash-2', { size: 14 })} Excluir</button>` : ''}
        </div>
      </form>
      <div class="card hide-app" style="flex:2; min-width:320px; background:var(--color-bg-secondary-auto);">
        <div class="t-label text-secondary" style="margin-bottom:8px;">PREVIEW DO PDF</div>
        <div id="ed-preview" style="background:var(--color-bg-primary-auto); border-radius:var(--borderRadius-md); padding:var(--spacing-4); box-shadow:var(--shadow-sm);"></div>
      </div>
    </div>`);
    desenharItens();
  }

  function desenharItens() {
    const editavel = podeEditar();
    const bloqueio = editavel ? '' : ' disabled';
    preencher('ed-itens', ed.itens.length ? ed.itens.map((it, i) => `
      <tr class="ed-item">
        <td><input class="input" aria-label="Descrição do item ${i + 1}" maxlength="255" value="${esc(it.descricao)}" oninput="Precificacao.editarItem(${i}, 'descricao', this.value)"${bloqueio}></td>
        <td><input class="input" aria-label="Quantidade do item ${i + 1}" inputmode="decimal" value="${esc(it.quantidade)}" oninput="Precificacao.editarItem(${i}, 'quantidade', this.value)"${bloqueio}></td>
        <td><input class="input" aria-label="Valor unitário do item ${i + 1}" inputmode="decimal" value="${esc(it.valor_unitario)}" oninput="Precificacao.editarItem(${i}, 'valor_unitario', this.value)"${bloqueio}></td>
        <td class="mono" id="ed-item-total-${i}"></td>
        ${editavel ? `<td><button type="button" class="table-icon-btn" onclick="Precificacao.removerItem(${i})" aria-label="Remover item ${i + 1}">${ic('trash-2', { size: 14 })}</button></td>` : ''}
      </tr>`).join('') : `<tr><td colspan="5" class="text-secondary">Nenhum item. ${editavel ? 'Clique em "+ Adicionar item".' : ''}</td></tr>`);
    atualizarPreview();
  }

  // Itens com números (o que vai para a API e para o preview). O total exibido é só uma prévia:
  // quem grava o total é a API.
  function itensCalculados() {
    return ed.itens.map((it) => {
      const quantidade = lerNumero(it.quantidade);
      const valorUnitario = lerNumero(it.valor_unitario);
      const ok = Number.isFinite(quantidade) && Number.isFinite(valorUnitario);
      return { descricao: it.descricao.trim(), quantidade, valor_unitario: valorUnitario, valor_total: ok ? Math.round(quantidade * valorUnitario * 100) / 100 : 0 };
    });
  }

  function atualizarPreview() {
    if (!el('ed-total') || !ed.proposta) return;
    const itens = itensCalculados();
    itens.forEach((it, i) => { const c = el('ed-item-total-' + i); if (c) c.textContent = brl(it.valor_total); });
    const total = Math.round(itens.reduce((t, it) => t + it.valor_total, 0) * 100) / 100;
    el('ed-total').textContent = brl(total);
    const p = ed.proposta;
    const usuario = VenturiAPI.usuarioSalvo() || {};
    preencher('ed-preview', htmlProposta({
      titulo: el('ed-titulo').value, cliente_nome: el('ed-cliente').value, profissional_nome: usuario.nome || '',
      data: p.enviada_em || p.created_at, valida_ate: p.valida_ate, validade_dias: lerNumero(el('ed-validade').value), texto_intro: el('ed-intro').value,
      itens: itens.map((it) => ({ ...it, quantidade: it.quantidade == null || Number.isNaN(it.quantidade) ? '' : it.quantidade, valor_unitario: it.valor_unitario || 0 })),
      valor_total: total, status: p.status, aceita_em: p.aceita_em, recusada_em: p.recusada_em,
      marca_venturi: usuario.plano !== 'pro' && usuario.plano !== 'business',
    }));
  }

  function editarItem(i, campo, valor) {
    ed.itens[i][campo] = valor;
  }
  function adicionarItem() {
    ed.itens.push({ descricao: '', quantidade: '1', valor_unitario: '' });
    desenharItens();
    const campos = document.querySelectorAll('#ed-itens input');
    if (campos.length) campos[campos.length - 3].focus();
  }
  function removerItem(i) {
    ed.itens.splice(i, 1);
    desenharItens();
  }
  function adicionarItemCalculadora() {
    const item = itemPendente();
    if (!item) return;
    ed.itens.push({ descricao: item.descricao, quantidade: String(item.quantidade).replace('.', ','), valor_unitario: numeroCampo(item.valor_unitario) });
    sessionStorage.removeItem(CHAVE_ITEM);
    const banner = el('ed-item-calc');
    if (banner) banner.remove();
    desenharItens();
    aviso('Item adicionado. Clique em Salvar.');
  }

  // Grava tudo (PATCH /propostas/:id com a lista inteira de itens). Devolve a proposta salva ou null.
  async function salvarProposta(silencioso) {
    if (!podeEditar()) return ed.proposta;
    const corpo = {
      cliente_nome: el('ed-cliente').value.trim(),
      cliente_email: el('ed-email').value.trim(),
      titulo: el('ed-titulo').value.trim(),
      texto_intro: el('ed-intro').value,
      validade_dias: lerNumero(el('ed-validade').value),
      itens: itensCalculados().map(({ descricao, quantidade, valor_unitario }) => ({ descricao, quantidade, valor_unitario })),
    };
    try {
      const r = await VenturiAPI.api('/propostas/' + encodeURIComponent(ed.proposta.id), { metodo: 'PATCH', corpo });
      mostrarEditor(r.proposta);
      if (!silencioso) aviso(['enviada', 'visualizada'].includes(r.proposta.status) ? 'Proposta salva. O cliente já vê a mudança no link.' : 'Proposta salva');
      return r.proposta;
    } catch (e) {
      avisarErro(e);
      return null;
    }
  }

  // Muda o status pelo editor. Antes, salva o que foi editado.
  async function mudarStatusEditor(novo) {
    if (novo === 'rascunho' && !confirm('Voltar para rascunho? O link público para de funcionar até você enviar de novo.')) return null;
    if (podeEditar() && !(await salvarProposta(true))) return null;
    const p = await mudarStatus(ed.proposta.id, novo);
    if (p) mostrarEditor(p);
    return p;
  }

  // O link só abre para o cliente depois de enviada: em rascunho, pergunta se pode marcar como enviada
  async function garantirEnviada() {
    if (ed.proposta.status !== 'rascunho') {
      if (podeEditar() && !(await salvarProposta(true))) return null;
      return ed.proposta;
    }
    if (!confirm('Para o cliente abrir o link, a proposta precisa estar enviada. Marcar como enviada?')) return null;
    return mudarStatusEditor('enviada');
  }

  async function copiarLink() {
    const p = await garantirEnviada();
    if (!p) return;
    const link = linkPublico(p);
    try {
      await navigator.clipboard.writeText(link);
      aviso('Link público copiado');
    } catch (e) {
      // sem permissão para a área de transferência: o link fica selecionado no campo para copiar à mão
      const campo = el('ed-link');
      if (campo) { campo.focus(); campo.select(); }
      aviso('Copie o link no campo "Link público"');
    }
  }

  // Abre o e-mail da pessoa com o link já escrito (o Venturi ainda não manda e-mail sozinho)
  async function enviarPorEmail() {
    const p = await garantirEnviada();
    if (!p) return;
    const assunto = 'Proposta: ' + p.titulo;
    const corpo = `Olá, ${p.cliente_nome}!\n\nSegue a proposta "${p.titulo}". Você pode ver, aceitar ou recusar por este link:\n${linkPublico(p)}\n`;
    location.href = `mailto:${encodeURIComponent(p.cliente_email || '')}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
  }

  // PDF pelo navegador: copia o preview (o mesmo HTML da página pública) para uma área só de impressão
  // e abre o "Imprimir". Não usa o link público, para não marcar a proposta como visualizada.
  function imprimirEditor() {
    atualizarPreview();
    let area = el('area-impressao');
    if (!area) {
      area = document.createElement('div');
      area.id = 'area-impressao';
      document.body.appendChild(area);
    }
    area.innerHTML = el('ed-preview').innerHTML;
    const tituloAntes = document.title;
    document.title = 'Proposta - ' + el('ed-cliente').value.trim(); // nome sugerido do arquivo
    document.body.classList.add('imprimindo');
    window.addEventListener('afterprint', () => {
      document.body.classList.remove('imprimindo');
      document.title = tituloAntes;
      area.innerHTML = '';
    }, { once: true });
    window.print();
  }

  async function novoLink() {
    if (!confirm('Gerar outro link? O link antigo para de funcionar.')) return;
    try {
      const r = await VenturiAPI.api(`/propostas/${encodeURIComponent(ed.proposta.id)}/novo-link`, { metodo: 'POST' });
      mostrarEditor(r.proposta);
      aviso('Link novo gerado');
    } catch (e) {
      avisarErro(e);
    }
  }

  async function excluirProposta() {
    if (!confirm('Excluir esta proposta? Não dá para desfazer.')) return;
    try {
      await VenturiAPI.api('/propostas/' + encodeURIComponent(ed.proposta.id), { metodo: 'DELETE' });
      aviso('Proposta excluída');
      location.hash = '#/precificacao/propostas';
    } catch (e) {
      avisarErro(e);
    }
  }

  // ============================================================
  // PÁGINA PÚBLICA DA PROPOSTA (/proposta/:token) — aberta pelo cliente, SEM login
  // Tudo que vem da API passa por esc() dentro do htmlProposta.
  // ============================================================
  const pub = { token: null, proposta: null };

  async function abrirPublica(token) {
    pub.token = token;
    try {
      const r = await VenturiAPI.publico('/publico/propostas/' + encodeURIComponent(token));
      mostrarPublica(r.proposta);
      // #/proposta/<token>?imprimir=1 já abre a janela de impressão quando a proposta carrega
      if (location.hash.includes('imprimir=1')) setTimeout(() => window.print(), 300);
    } catch (e) {
      preencher('pub-conteudo', `<div class="t-h4" style="margin-bottom:8px;">Proposta não encontrada</div><p class="text-secondary">${esc(e.message)}</p>`);
    }
  }

  function mostrarPublica(p) {
    pub.proposta = p;
    document.title = 'Proposta - ' + p.cliente_nome; // vira o nome sugerido do arquivo ao salvar em PDF
    const aberta = ['enviada', 'visualizada'].includes(p.status) && !p.vencida;
    let rodape = '';
    if (aberta) {
      rodape = `
      <div class="row no-print" style="gap:var(--spacing-3); margin-top:var(--spacing-5);" id="pub-botoes">
        <button type="button" class="btn btn-primary" style="flex:1;" onclick="Precificacao.aceitarPublica()">Aceitar proposta</button>
        <button type="button" class="btn btn-secondary" style="flex:1;" onclick="Precificacao.mostrarRecusa()">Recusar</button>
      </div>
      <form class="no-print" id="pub-recusa" hidden style="margin-top:var(--spacing-4);" onsubmit="event.preventDefault(); Precificacao.recusarPublica()">
        <label class="field"><span class="field-label">Quer contar o motivo? (opcional)</span><textarea class="input" style="width:100%;" rows="3" maxlength="500" id="pub-motivo" placeholder="Ex.: o prazo não atende"></textarea></label>
        <button type="submit" class="btn btn-secondary btn-block">Confirmar recusa</button>
      </form>
      ${p.valida_ate ? `<p class="t-caption text-secondary no-print" style="margin-top:var(--spacing-3); text-align:center;">Você pode responder até ${dataBR(p.valida_ate)}.</p>` : ''}`;
    } else if (p.vencida) {
      rodape = `<p class="text-secondary" style="margin-top:var(--spacing-4);">Esta proposta venceu em ${dataBR(p.valida_ate)}. Peça uma proposta atualizada para ${esc(p.profissional.nome)}.</p>`;
    }
    rodape += `<button type="button" class="btn btn-ghost btn-block no-print" style="margin-top:var(--spacing-3);" onclick="window.print()">${ic('download')} Baixar PDF</button>`;
    preencher('pub-conteudo', htmlProposta({
      titulo: p.titulo, cliente_nome: p.cliente_nome, profissional_nome: p.profissional.nome,
      data: p.enviada_em || p.created_at, valida_ate: p.valida_ate, validade_dias: p.validade_dias, texto_intro: p.texto_intro,
      itens: p.itens, valor_total: p.valor_total, status: p.status, aceita_em: p.aceita_em, recusada_em: p.recusada_em,
      marca_venturi: p.marca_venturi,
    }) + rodape);
  }

  async function decidirPublica(acao, corpo) {
    try {
      const r = await VenturiAPI.publico(`/publico/propostas/${encodeURIComponent(pub.token)}/${acao}`, { metodo: 'POST', corpo });
      mostrarPublica(r.proposta);
      aviso(acao === 'aceitar' ? `Proposta aceita! ${r.proposta.profissional.nome} vai ver no funil.` : 'Resposta enviada. Obrigado por avisar!');
    } catch (e) {
      avisarErro(e);
    }
  }

  function aceitarPublica() {
    if (!confirm(`Aceitar a proposta de ${pub.proposta.profissional.nome} no valor de ${brl(pub.proposta.valor_total)}?`)) return;
    decidirPublica('aceitar');
  }

  function mostrarRecusa() {
    el('pub-recusa').hidden = false;
    el('pub-motivo').focus();
  }

  function recusarPublica() {
    const motivo = el('pub-motivo').value.trim();
    decidirPublica('recusar', motivo ? { motivo } : {});
  }

  return {
    // página pública
    abrirPublica, aceitarPublica, mostrarRecusa, recusarPublica,
    // editor
    abrirEditor, atualizarPreview, editarItem, adicionarItem, removerItem, adicionarItemCalculadora,
    salvarProposta, mudarStatusEditor, copiarLink, enviarPorEmail, imprimirEditor, novoLink, excluirProposta, htmlProposta,
    // funil
    abrirFunil, carregarFunil, todosOsMeses, filtrarCliente, mudarStatus, novaProposta,
    // calculadora
    abrirCalculadora, salvarConfig, calcular, usarNaProposta,
    // custos
    abrirCustos, carregarVariaveis, novoCusto, editarCusto, excluirCusto,
    // utilitários (usados também pelas telas em pages.js)
    brl, lerNumero, numeroCampo, dataBR, mesAtual, hoje, esc, el, badgeStatus, preencher, erroNaTela, STATUS_NOME,
  };
})();
