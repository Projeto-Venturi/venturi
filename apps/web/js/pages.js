// ============================================================
// Venturi — dados e templates das telas do protótipo
// ============================================================

// Ícone oficial do Google (multicolorido), usado nos botões "Continuar com Google".
// Não vem do Lucide — é uma marca própria, então fica embutido aqui como SVG.
const GOOGLE_ICON = `<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#FFC107" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"/><path fill="#FF3D00" d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"/><path fill="#4CAF50" d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"/><path fill="#1976D2" d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z"/></svg>`;

// 5 nichos gerais oferecidos no cadastro e no onboarding
const NICHOS = ['Design e Criação', 'Tecnologia e Desenvolvimento', 'Marketing e Comunicação', 'Consultoria e Serviços', 'Comércio e Vendas'];
function nichoOptions() {
  return NICHOS.map(n => `<option>${n}</option>`).join('');
}

const FUNCOES = {
  financeiro:  { label: 'Financeiro',  color: 'var(--color-semantic-funcao-financeiro)' },
  operacional: { label: 'Operacional', color: 'var(--color-semantic-funcao-operacional)' },
  marketing:   { label: 'Marketing',   color: 'var(--color-semantic-funcao-marketing)' },
  vendas:      { label: 'Vendas',      color: 'var(--color-semantic-funcao-vendas)' },
};

// Projetos — compartilhado entre a listagem (/projetos) e o Quadro de Tarefas
// (/projetos/:id/quadro), que só é alcançável clicando num projeto daqui.
const PROJETOS = [
  { id: '1', name: 'Identidade Visual · Ana Ferreira', funcaoKey: 'marketing', progress: 70 },
  { id: '2', name: 'Site Institucional · Studio Verde', funcaoKey: 'operacional', progress: 40 },
  { id: '3', name: 'Consultoria Financeira · Loja Boa Vista', funcaoKey: 'financeiro', progress: 90 },
  { id: '4', name: 'Campanha de Lançamento', funcaoKey: 'vendas', progress: 20 },
];

// Status de projeto (valor no banco → texto na tela)
const STATUS_PROJETO = { ativo: 'Em andamento', pausado: 'Pausado', concluido: 'Concluído', arquivado: 'Arquivado' };

// Colunas do quadro (status da tarefa no banco → título e cor)
const COLUNAS_TAREFA = [
  ['a_fazer', 'A fazer', 'var(--color-semantic-kanban-a-fazer)'],
  ['em_andamento', 'Em andamento', 'var(--color-semantic-kanban-em-andamento)'],
  ['concluido', 'Concluído', 'var(--color-semantic-kanban-concluido)'],
];

// Quadro de um projeto real: começa vazio e o app.js (carregarQuadro) preenche com a API.
function quadroProjetoReal() {
  return `
    ${meta('/app/projetos/:id/quadro', 'Funcionalidade completa')}
    <div class="page-header">
      <div>
        <div class="row" style="gap:10px; flex-wrap:wrap;">
          <div class="t-h3" id="quadro-titulo">Carregando...</div>
          <span id="quadro-funcao"></span>
          ${offlineBadge()}
        </div>
        <div class="page-sub" id="quadro-sub"></div>
      </div>
      <div class="row hide-app" style="gap:8px;" id="quadro-acoes" hidden>
        <button class="btn btn-secondary" onclick="Venturi.editarProjetoAtual()">${ic('pencil', {size:16})} Editar</button>
        <button class="btn btn-ghost" style="color:var(--color-semantic-status-error);" onclick="Venturi.excluirProjetoAtual()">${ic('trash-2', {size:16})} Excluir</button>
      </div>
    </div>
    <div class="kanban">
      ${COLUNAS_TAREFA.map(([status, label, cor]) => `
      <div class="kanban-col">
        <div class="kanban-col-head" style="background:${cor}; color:#fff; padding:10px 14px; border-radius:var(--borderRadius-md); justify-content:space-between;">
          <span class="t-label" style="color:#fff;">${label}</span>
          <span id="quadro-conta-${status}" style="background:rgba(255,255,255,0.28); color:#fff; padding:1px 9px; border-radius:var(--borderRadius-full); font-size:12px; font-weight:600;">0</span>
        </div>
        <div class="stack" style="gap:var(--spacing-3);" id="quadro-col-${status}" data-cor="${cor}"></div>
      </div>`).join('')}
    </div>
  `;
}

const PROPOSTA_COLORS = {
  rascunho: 'var(--color-semantic-proposta-rascunho)',
  enviada: 'var(--color-semantic-proposta-enviada)',
  visualizada: 'var(--color-semantic-proposta-visualizada)',
  aceita: 'var(--color-semantic-proposta-aceita)',
  recusada: 'var(--color-semantic-proposta-recusada)',
};

// Cada card do funil aponta pro cliente certo aqui, em vez de todos caírem no mesmo editor.
const PROPOSTAS_DETALHE = {
  '1': { cliente: 'Loja Nova Era', email: 'contato@lojanovaera.com' },
  '2': { cliente: 'Ana Ferreira Design', email: 'ana@email.com' },
  '3': { cliente: 'Studio Verde', email: 'contato@studioverde.com' },
  '4': { cliente: 'Café Aroma', email: 'contato@cafearoma.com' },
  '5': { cliente: 'Studio Verde', email: 'contato@studioverde.com' },
  '6': { cliente: 'Loja Boa Vista', email: 'contato@lojaboavista.com' },
};

// Custos — compartilhado entre a página de Custos (onde são editados) e a
// Calculadora, que soma esses valores nos campos "(auto)".
const CUSTOS_FIXOS = [
  { id: 'f1', desc: 'Assinatura de software', categoria: 'Ferramentas', recorrencia: 'Mensal', valor: 180 },
  { id: 'f2', desc: 'Internet e telefone', categoria: 'Infra', recorrencia: 'Mensal', valor: 220 },
  { id: 'f3', desc: 'Contador', categoria: 'Serviços', recorrencia: 'Mensal', valor: 250 },
];
const CUSTOS_VARIAVEIS = [
  { id: 'v1', desc: 'Banco de imagens', projeto: 'Identidade Visual · Ana Ferreira', valor: 90 },
];

function formatBRL(n) {
  return 'R$ ' + Number(n || 0).toLocaleString('pt-BR');
}
function numBR(n) {
  return Number(n || 0).toLocaleString('pt-BR');
}

// Planilhas — estado editável de cada modelo. Vive só nesta sessão (sem
// back-end ainda), mas já mostra de verdade a fórmula recalculando.
const PLANILHA_FLUXO = {
  meses: ['Jan', 'Fev', 'Mar'],
  receita: [4200, 5100, 8420],
  custosFixos: [1800, 1800, 1900],
};
const PLANILHA_DRE = {
  receitaBruta: 8420,
  impostos: 337,
  custosFixos: 1900,
  custosVariaveis: 640,
};
const PLANILHA_METAS = [
  { label: 'Receita mensal', atual: 8420, objetivo: 10000, moeda: true },
  { label: 'Novos clientes', atual: 3, objetivo: 5, moeda: false },
  { label: 'Reserva de emergência', atual: 2400, objetivo: 6000, moeda: true },
];
const PLANILHA_MARKETING = [
  { canal: 'Instagram Ads', investimento: 450, leads: 12 },
  { canal: 'Indicação', investimento: 0, leads: 5 },
  { canal: 'Google Ads', investimento: 300, leads: 6 },
];

// Planilhas criadas do zero pela pessoa (pop-up "Nova planilha" > "Em branco").
const PLANILHAS_CUSTOM = [];

function calcHint(row, human, formula) {
  return `<div class="calc-hint">${ic('lightbulb', {size:16})}<span><b>${row}</b> é calculado automaticamente: ${human}. <span class="t-mono" style="font-size:11px;">(${formula})</span></span></div>`;
}

// Posts/tópicos individuais (/comunidade/post/:id) — cada cartão do Feed e do
// Fórum aponta pra uma entrada real aqui, em vez de todos caírem no mesmo id.
const POSTS = {
  '1': { author: 'Carlos M.', avatar: 'CM', time: '2h atrás', title: 'Como vocês lidam com clientes que pedem desconto após a proposta aceita?', body: 'Aconteceu comigo essa semana e fiquei sem saber a melhor forma de responder sem perder o cliente.', likes: 24, useful: 5 },
  '2': { author: 'Fernanda R.', avatar: 'F', time: '5h atrás', title: 'Fechei meu primeiro contrato de R$ 5k usando a calculadora do Venturi.', body: 'Usei a calculadora por serviço, ajustei a margem sugerida pela IA e o cliente aceitou de primeira.', likes: 31, useful: 9 },
  '3': { author: 'Diego A.', avatar: 'D', time: '1 dia atrás', title: 'Preciso de um parceiro dev para projeto de e-commerce, alguém disponível?', body: 'Tenho um cliente fechado que precisa de uma loja virtual completa. Buscando alguém pra dividir o projeto.', likes: 12, useful: 3 },
  '4': { author: 'Ana Ferreira', avatar: 'AN', time: '2 dias atrás', title: 'Guia: como declarar como MEI em 2026', body: 'Reuni aqui o passo a passo atualizado pra declaração anual do MEI, direto do que aprendi esse ano.', likes: 58, useful: 20 },
  '5': { author: 'Diego A.', avatar: 'D', time: '3 dias atrás', title: 'Vale a pena abrir CNPJ ou continuar autônomo?', body: 'Estou pesando os prós e contras há um tempo, queria ouvir experiências de quem já passou por essa decisão.', likes: 18, useful: 6 },
  '6': { author: 'Studio Verde', avatar: 'S', time: '4 dias atrás', title: 'Como separar conta pessoal da PJ?', body: 'Comecei a misturar as contas no início e virou uma bagunça. Como vocês organizam isso?', likes: 14, useful: 4 },
  '7': { author: 'Fernanda R.', avatar: 'F', time: '5 dias atrás', title: 'Dicas de reserva de emergência para solo founders', body: 'Sem CLT, sem rede de segurança. Compartilhando como monto minha reserva mês a mês.', likes: 27, useful: 11 },
};

// Comentários por post — "mine: true" marca os que são do usuário logado
// (Carlos M.), que podem ser editados/excluídos. Só o post 1 vem com um
// exemplo de conversa; os outros começam sem respostas.
const POST_COMMENTS = {
  '1': [
    { id: 'c1', author: 'Fernanda R.', avatar: 'F', text: 'Eu sempre deixo claro no contrato que reajustes de escopo geram novo valor.', mine: false, likes: 3, liked: false, replies: [
      { id: 'c1-1', author: 'Carlos M.', avatar: 'CM', text: 'Faz sentido, vou adicionar essa cláusula. Obrigado!', mine: true, likes: 0, liked: false, replies: [] },
    ] },
  ],
};

// Mensagens Diretas — conversas de exemplo (usado pela troca de conversa em app.js)
const CONVERSATIONS = {
  fernanda: { n: 'Fernanda R.', online: true, unread: 2, last: 'Combinado, te envio hoje!',
    messages: [
      { who: 'them', text: 'Oi! Vi sua publicação sobre a calculadora, como você configurou a margem?' },
      { who: 'me', text: 'Usei a sugestão da IA e ajustei +5% pro meu nicho' },
      { who: 'them', text: 'Combinado, te envio hoje!' },
    ] },
  diego: { n: 'Diego A.', online: false, unread: 0, last: 'Vou revisar o orçamento',
    messages: [
      { who: 'me', text: 'Consegue revisar o orçamento da campanha até amanhã?' },
      { who: 'them', text: 'Vou revisar o orçamento' },
    ] },
  studio: { n: 'Studio Verde', online: true, unread: 0, last: 'Obrigado pela parceria :)',
    messages: [
      { who: 'them', text: 'Fechamos a parceria pro projeto do site!' },
      { who: 'me', text: 'Perfeito, bora começar' },
      { who: 'them', poll: { id: 'poll-studio', name: 'Site institucional · fase 2', funcaoKey: 'operacional', prazo: '2026-12-15', desc: 'Páginas de serviços e blog, no mesmo layout da fase 1.', status: 'pending', contactName: 'Studio Verde' } },
      { who: 'them', text: 'Obrigado pela parceria :)' },
    ] },
};

function funcaoTag(key) {
  const h = FUNCOES[key];
  return `<span class="funcao-tag"><span class="funcao-dot" style="background:${h.color}"></span>${h.label}</span>`;
}

// ------------------------------------------------------------
// Conteúdo dos pop-ups de criação (Novo projeto / Nova tarefa / Novo tópico)
// São só para visualização — não gravam nada de verdade ainda.
// ------------------------------------------------------------
function novoProjetoModalBody() {
  return `
    <label class="field"><span class="field-label">Nome do projeto</span><input class="input" placeholder="Ex: Identidade visual para..."></label>
    <label class="field"><span class="field-label">Função</span><select class="input">${Object.values(FUNCOES).map(h => `<option>${h.label}</option>`).join('')}</select></label>
    <label class="field"><span class="field-label">Prazo estimado</span><input class="input" type="date"></label>
    <label class="field"><span class="field-label">Descrição (opcional)</span><textarea class="input" rows="3" placeholder="Detalhes do projeto..."></textarea></label>
  `;
}

function novaTarefaModalBody(coluna) {
  return `
    <label class="field"><span class="field-label">Título da tarefa</span><input class="input" placeholder="Ex: Criar variações do logotipo"></label>
    <div class="row" style="gap:var(--spacing-3);">
      <label class="field" style="flex:1;"><span class="field-label">Função</span><select class="input">${Object.values(FUNCOES).map(h => `<option>${h.label}</option>`).join('')}</select></label>
      <label class="field" style="flex:1;"><span class="field-label">Prioridade</span><select class="input"><option>Normal</option><option>Alta</option></select></label>
    </div>
    <label class="field"><span class="field-label">Prazo</span><input class="input" type="date"></label>
    <p class="text-secondary t-caption">Essa tarefa entra na coluna <b>${coluna}</b>.</p>
  `;
}

function novoTopicoModalBody() {
  return `
    <label class="field"><span class="field-label">Título do tópico</span><input class="input" placeholder="Sua dúvida ou assunto..."></label>
    <label class="field"><span class="field-label">Categoria</span><select class="input"><option>Financeiro</option><option>Marketing</option><option>Jurídico</option><option>Tech</option><option>Geral</option></select></label>
    <label class="field"><span class="field-label">Conteúdo</span><textarea class="input" rows="5" placeholder="Escreva os detalhes..."></textarea></label>
  `;
}

function novaPlanilhaModalBody() {
  return `
    <label class="field"><span class="field-label">Nome da planilha</span><input class="input" id="nova-planilha-nome" placeholder="Ex: Fluxo de Caixa 2026"></label>
    <label class="field"><span class="field-label">Modelo</span><select class="input" id="nova-planilha-modelo" onchange="Venturi.toggleNovaPlanilhaCustom(this.value)">
      <option>Fluxo de Caixa</option><option>DRE</option><option>Metas</option><option>Marketing</option><option value="Em branco">Em branco (criar do zero)</option>
    </select></label>
    <div class="checkbox-row">
      <input type="checkbox" id="planilha-ia" checked>
      <label for="planilha-ia" style="display:inline-flex; align-items:center; gap:6px;">${ic('sparkles', {size:14})} Preencher automaticamente com a IA</label>
    </div>
    <div id="nova-planilha-custom-fields" style="display:none; margin-top:var(--spacing-2);">
      <p class="text-secondary t-caption" style="margin-bottom:var(--spacing-2);">Escreva as colunas e as linhas — a gente monta a tabela pra você.</p>
      <label class="field"><span class="field-label">Colunas (separadas por vírgula)</span><input class="input" id="nova-planilha-colunas" placeholder="Ex: Categoria, Jan, Fev, Mar"></label>
      <label class="field"><span class="field-label">Linhas (uma por linha, valores separados por vírgula)</span><textarea class="input" rows="4" id="nova-planilha-linhas" placeholder="Ex:
Receita, 4200, 5100, 8420
Custos fixos, 1800, 1800, 1900"></textarea></label>
    </div>
  `;
}

function novaPropostaModalBody() {
  return `
    <label class="field"><span class="field-label">Cliente</span><input class="input" placeholder="Nome do cliente ou empresa"></label>
    <label class="field"><span class="field-label">Valor estimado</span><input class="input" placeholder="R$ 0,00"></label>
    <label class="field"><span class="field-label">Data prevista</span><input class="input" type="date"></label>
  `;
}

function novaPublicacaoModalBody() {
  return `
    <label class="field"><span class="field-label">Tipo</span><select class="input"><option>Post</option><option>Dúvida</option><option>Parceria</option><option>Oportunidade</option></select></label>
    <label class="field"><span class="field-label">O que você quer compartilhar?</span><textarea class="input" rows="4" placeholder="Escreva aqui..."></textarea></label>
  `;
}

function enqueteModalBody() {
  return `
    <label class="field"><span class="field-label">Nome do projeto</span><input class="input" id="enquete-nome" placeholder="Ex: Identidade visual para..."></label>
    <label class="field"><span class="field-label">Função</span><select class="input" id="enquete-funcao">${Object.entries(FUNCOES).map(([k, h]) => `<option value="${k}">${h.label}</option>`).join('')}</select></label>
    <label class="field"><span class="field-label">Prazo estimado</span><input class="input" type="date" id="enquete-prazo"></label>
    <label class="field"><span class="field-label">Descrição (opcional)</span><textarea class="input" rows="3" id="enquete-desc" placeholder="Detalhes da proposta..."></textarea></label>
  `;
}

function custoFixoModalBody(c) {
  c = c || {};
  const categorias = ['Ferramentas', 'Infra', 'Serviços', 'Outro'];
  const recorrencias = ['Mensal', 'Anual', 'Único'];
  return `
    <label class="field"><span class="field-label">Descrição</span><input class="input" id="custo-fixo-desc" value="${c.desc || ''}" placeholder="Ex: Assinatura de software"></label>
    <div class="row" style="gap:var(--spacing-3);">
      <label class="field" style="flex:1;"><span class="field-label">Categoria</span><select class="input" id="custo-fixo-categoria">${categorias.map(cat => `<option ${cat === c.categoria ? 'selected' : ''}>${cat}</option>`).join('')}</select></label>
      <label class="field" style="flex:1;"><span class="field-label">Recorrência</span><select class="input" id="custo-fixo-recorrencia">${recorrencias.map(r => `<option ${r === c.recorrencia ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
    </div>
    <label class="field"><span class="field-label">Valor mensal (R$)</span><input class="input" type="number" min="0" step="1" id="custo-fixo-valor" value="${c.valor != null ? c.valor : ''}" placeholder="0"></label>
  `;
}

function custoVariavelModalBody(c) {
  c = c || {};
  return `
    <label class="field"><span class="field-label">Descrição</span><input class="input" id="custo-var-desc" value="${c.desc || ''}" placeholder="Ex: Banco de imagens"></label>
    <label class="field"><span class="field-label">Projeto vinculado</span><select class="input" id="custo-var-projeto">${PROJETOS.map(p => `<option ${p.name === c.projeto ? 'selected' : ''}>${p.name}</option>`).join('')}</select></label>
    <label class="field"><span class="field-label">Valor (R$)</span><input class="input" type="number" min="0" step="1" id="custo-var-valor" value="${c.valor != null ? c.valor : ''}" placeholder="0"></label>
  `;
}

function compartilharContaModalBody() {
  const contatos = [
    { name: 'Ana Ferreira', niche: 'Identidade visual e branding' },
    { name: 'Diego A.', niche: 'Marketing digital' },
    { name: 'Studio Verde', niche: 'Desenvolvimento web' },
  ];
  return `
    <p class="text-secondary t-caption" style="margin-bottom:10px;">Escolha um contato do Venturi para compartilhar nesta conversa.</p>
    <div class="stack" style="gap:8px;">
      ${contatos.map((c, i) => `
        <label class="contact-pick-row">
          <input type="radio" name="contato-share" value="${i}" data-name="${c.name}" data-niche="${c.niche}" ${i === 0 ? 'checked' : ''}>
          <span class="avatar avatar-sm">${c.name[0]}</span>
          <span><b>${c.name}</b><div class="t-caption text-secondary">${c.niche}</div></span>
        </label>`).join('')}
    </div>
  `;
}

// Icon helper (Lucide) — renders as <i data-lucide="name">, swapped for the
// real inline SVG by lucide.createIcons() after each page render.
function ic(name, opts) {
  const style = opts && opts.size ? ` style="width:${opts.size}px;height:${opts.size}px;"` : '';
  return `<i data-lucide="${name}"${style} aria-hidden="true"></i>`;
}

function meta(route, access) {
  return `<div class="proto-meta">
    <span class="t-mono text-secondary">${route}</span>
    <span class="badge badge-info">${access}</span>
  </div>`;
}

function kpi(label, value, note, tone) {
  const toneColor = tone === 'up' ? 'var(--color-semantic-status-success)' : tone === 'down' ? 'var(--color-semantic-status-error)' : 'var(--color-text-secondary-auto)';
  return `<div class="card" style="flex:1; min-width:180px;">
    <div class="t-label text-secondary">${label}</div>
    <div class="t-h2" style="margin:4px 0;">${value}</div>
    <div class="t-caption" style="color:${toneColor}">${note}</div>
  </div>`;
}

function sectionLabel(text) {
  return `<div class="t-label text-secondary" style="margin-bottom:var(--spacing-3); letter-spacing:var(--typography-letterSpacing-wide);">${text}</div>`;
}

// data: [{label, value}], unit ex.: 'h' ou 'R$ '
function barChart(title, data, unit) {
  const max = Math.max(...data.map(d => d.value));
  return `<div class="card" style="flex:1; min-width:280px;">
    <div class="card-title">${title}</div>
    <div style="display:flex; align-items:flex-end; gap:10px; height:160px;">
      ${data.map(d => `
        <div style="flex:1; display:flex; flex-direction:column; align-items:center; justify-content:flex-end; gap:6px; height:100%;">
          <span class="t-caption text-secondary">${unit || ''}${d.value.toLocaleString('pt-BR')}</span>
          <div style="width:100%; max-width:32px; background:var(--color-accent-auto); border-radius:4px 4px 0 0; height:${Math.max(6, Math.round(d.value / max * 100))}%;"></div>
          <span class="t-caption text-secondary">${d.label}</span>
        </div>`).join('')}
    </div>
  </div>`;
}

// segments: [{label, value, color}]
function donutChart(title, segments, opts) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  let acc = 0;
  const stops = segments.map(s => {
    const start = acc / total * 360;
    acc += s.value;
    const end = acc / total * 360;
    return `${s.color} ${start}deg ${end}deg`;
  }).join(', ');
  return `<div class="card" style="flex:1; min-width:280px;">
    <div class="card-title">${title}</div>
    <div class="row" style="gap:var(--spacing-6); align-items:center; flex-wrap:wrap;">
      <div style="position:relative; width:140px; height:140px; flex-shrink:0;">
        <div style="width:140px; height:140px; border-radius:50%; background:conic-gradient(${stops});"></div>
        <div style="position:absolute; inset:22px; border-radius:50%; background:var(--color-bg-primary-auto); display:flex; align-items:center; justify-content:center; text-align:center;">
          <span class="t-caption text-secondary">${opts && opts.center ? opts.center : total + (opts && opts.unit ? opts.unit : '')}</span>
        </div>
      </div>
      <div class="stack" style="gap:8px; flex:1; min-width:140px;">
        ${segments.map(s => `<div class="row" style="gap:8px;"><span style="width:10px;height:10px;border-radius:50%;background:${s.color};display:inline-block;flex-shrink:0;"></span><span class="t-body">${s.label}</span><span class="text-secondary t-caption" style="margin-left:auto;">${Math.round(s.value / total * 100)}%</span></div>`).join('')}
      </div>
    </div>
  </div>`;
}

// ------------------------------------------------------------
// SIDEBARS por módulo (item 1.2)
// ------------------------------------------------------------
const MODULES = {
  organizacao: {
    label: 'Organização',
    items: [
      { icon: ic('layout-dashboard'), label: 'Dashboard', route: '/dashboard' },
      { icon: ic('folder'), label: 'Projetos', route: '/projetos' },
      { icon: ic('file-spreadsheet'), label: 'Planilhas', route: '/planilhas' },
      { icon: ic('trending-up'), label: 'Relatórios', route: '/relatorios' },
    ],
  },
  precificacao: {
    label: 'Precificação',
    items: [
      { icon: ic('calculator'), label: 'Calculadora', route: '/precificacao/calculadora' },
      { icon: ic('wallet'), label: 'Custos', route: '/precificacao/custos' },
      { icon: ic('filter'), label: 'Propostas', route: '/precificacao/propostas' },
    ],
  },
  comunidade: {
    label: 'Comunidade',
    items: [
      { icon: ic('rss'), label: 'Feed', route: '/comunidade/feed' },
      { icon: ic('message-square'), label: 'Fórum', route: '/comunidade/forum/financeiro' },
      { icon: ic('mail'), label: 'Mensagens', route: '/comunidade/mensagens' },
    ],
  },
  conta: {
    label: 'Conta',
    items: [
      { icon: ic('user'), label: 'Perfil público', route: '/perfil/42' },
      { icon: ic('settings'), label: 'Configurações', route: '/configuracoes' },
    ],
  },
};

// ------------------------------------------------------------
// PÁGINAS — cada entrada: path (com :params), section (para o menu),
// title, access badge, chrome: 'public' | 'app' | 'bare', module (sidebar), render()
// ------------------------------------------------------------
const PAGES = [

// ===================== 2. PÁGINAS PÚBLICAS =====================
{
  path: '/', section: '2. Páginas Públicas', title: 'Landing Page', access: 'Pública', chrome: 'public',
  render: () => `
  ${meta('/', 'Pública')}
  <section style="padding:var(--spacing-16) var(--spacing-8); text-align:center; background:linear-gradient(180deg,var(--color-brand-cherry) 0%, var(--color-brand-cherry-mid) 100%); color:#fff; border-radius:var(--borderRadius-2xl); margin-bottom:var(--spacing-12);">
    <div class="t-label" style="color:var(--color-brand-matcha); margin-bottom:var(--spacing-4);">PLATAFORMA PARA EMPREENDEDORES SOLO</div>
    <h1 class="t-h1" style="max-width:760px;margin:0 auto var(--spacing-5);">Organize, precifique e cresça <span style="color:var(--color-brand-matcha)">sem sócio, sem equipe, sem planilha bagunçada.</span></h1>
    <p class="t-body-light" style="max-width:560px;margin:0 auto var(--spacing-8); opacity:.9;">O Venturi junta gestão de projetos, precificação inteligente e uma comunidade de empreendedores solo, com uma IA que entende seu negócio.</p>
    <div class="row" style="justify-content:center; gap:var(--spacing-4);">
      <a href="#/cadastro" class="btn btn-accent">Começar grátis</a>
      <a href="#/login" class="btn btn-secondary on-brand" style="border-color:#fff;color:#fff;">Já tenho conta</a>
    </div>
  </section>

  <section style="margin-bottom:var(--spacing-12);">
    <h2 class="t-h2" style="text-align:center;margin-bottom:var(--spacing-8);">Três funções, um só painel</h2>
    <div class="grid-auto" style="grid-template-columns:repeat(3,1fr);">
      <div class="card"><div style="color:var(--color-accent-auto);">${ic('kanban', {size:28})}</div><div class="card-title">Organização</div><p class="text-secondary">Quadro de tarefas, planilhas inteligentes e funções do empreendedor num só lugar.</p></div>
      <div class="card"><div style="color:var(--color-accent-auto);">${ic('calculator', {size:28})}</div><div class="card-title">Precificação</div><p class="text-secondary">Calculadora com IA sugere preço justo com base nos seus custos reais.</p></div>
      <div class="card"><div style="color:var(--color-accent-auto);">${ic('rss', {size:28})}</div><div class="card-title">Comunidade</div><p class="text-secondary">Fórum e feed com outros solo founders trocando experiência real.</p></div>
    </div>
  </section>

  <section class="card" style="margin-bottom:var(--spacing-12); background:var(--color-bg-secondary-auto); text-align:center; padding:var(--spacing-12);">
    <div class="t-label text-secondary" style="margin-bottom:var(--spacing-4);">DEMONSTRAÇÃO</div>
    <div style="background:var(--color-brand-dark); border-radius:var(--borderRadius-lg); height:280px; display:flex; align-items:center; justify-content:center; gap:8px; color:var(--color-brand-matcha);">${ic('play')} Demo animada do produto</div>
  </section>

  <section style="margin-bottom:var(--spacing-12);">
    <h2 class="t-h2" style="text-align:center;margin-bottom:var(--spacing-6);">Para quem é o Venturi</h2>
    <div class="grid-auto" style="grid-template-columns:repeat(3,1fr);">
      <div class="card"><b>Freelancers</b><p class="text-secondary t-caption">Designers, devs, redatores cobrando por projeto.</p></div>
      <div class="card"><b>MEIs</b><p class="text-secondary t-caption">Prestadores de serviço formalizados sozinhos.</p></div>
      <div class="card"><b>Consultores</b><p class="text-secondary t-caption">Vendem tempo e expertise, precisam precificar bem.</p></div>
    </div>
  </section>

  <section style="margin-bottom:var(--spacing-12);">
    <h2 class="t-h2" style="text-align:center;margin-bottom:var(--spacing-6);">Venturi vs. planilha solta</h2>
    <div class="table-wrap"><table class="grid">
      <tr><th>Recurso</th><th>Planilha / caderno</th><th>Venturi</th></tr>
      <tr><td>Precificação com margem sugerida</td><td class="text-secondary">${ic('x')}</td><td><span class="badge badge-success">${ic('check')} com IA</span></td></tr>
      <tr><td>Quadro de tarefas</td><td class="text-secondary">${ic('x')}</td><td><span class="badge badge-success">${ic('check')}</span></td></tr>
      <tr><td>Comunidade de apoio</td><td class="text-secondary">${ic('x')}</td><td><span class="badge badge-success">${ic('check')}</span></td></tr>
    </table></div>
  </section>

  <section style="margin-bottom:var(--spacing-12);">
    <h2 class="t-h2" style="text-align:center;margin-bottom:var(--spacing-6);">Quem já usa</h2>
    <div class="grid-auto" style="grid-template-columns:repeat(3,1fr);">
      ${['"Parei de cobrar barato demais depois da calculadora de preço."','"O quadro de tarefas me ajudou a organizar a rotina no meu próprio ritmo."','"A comunidade resolveu uma dúvida jurídica em 1 dia."'].map(t=>`<div class="card"><p class="t-body-light">${t}</p><div class="row" style="gap:8px;margin-top:12px;"><div class="avatar avatar-sm">JS</div><span class="t-caption text-secondary">Empreendedor(a) solo</span></div></div>`).join('')}
    </div>
  </section>

  <section style="margin-bottom:var(--spacing-12);">
    <h2 class="t-h2" style="text-align:center;margin-bottom:var(--spacing-6);">Planos e preços</h2>
    <div class="grid-auto" style="grid-template-columns:repeat(2,1fr); max-width:720px; margin:0 auto;">
      <div class="card"><div class="t-label text-secondary">FREE</div><div class="t-h2">R$ 0</div><p class="text-secondary t-caption">3 projetos ativos, tarefas ilimitadas, 5 propostas/mês, 20 mensagens de IA/dia</p><a class="btn btn-secondary btn-block" style="margin-top:12px;" href="#/cadastro">Começar</a></div>
      <div class="card" style="border-color:var(--color-accent-auto); box-shadow:var(--shadow-brand);"><div class="t-label" style="color:var(--color-accent-auto)">PRO</div><div class="t-h2" style="white-space:nowrap;">R$ 29,90<span class="t-caption text-secondary"> /mês</span></div><p class="text-secondary t-caption">ou R$ 299/ano (2 meses grátis). Projetos e propostas ilimitados, PDF sem marca, 60 mensagens de IA/dia</p><a class="btn btn-primary btn-block" style="margin-top:12px;" href="#/cadastro" onclick="Venturi.assinarProLanding(event)">Assinar Pro</a></div>
    </div>
  </section>

  <section style="margin-bottom:var(--spacing-12); max-width:640px; margin-left:auto; margin-right:auto;">
    <h2 class="t-h2" style="text-align:center;margin-bottom:var(--spacing-6);">Perguntas frequentes</h2>
    <div class="stack" style="gap:8px;">
      ${[
        ['Preciso de CNPJ para usar?', 'Não. Você pode usar o Venturi como autônomo, MEI ou qualquer outro CNPJ. Alguns recursos (como emissão fiscal) funcionam melhor com CNPJ, mas não são obrigatórios.'],
        ['Posso cancelar quando quiser?', 'Sim, sem multa ou fidelidade. Seu plano continua ativo até o fim do período já pago.'],
        ['A Venturi IA substitui um contador?', 'Não. Ela ajuda a organizar e sugerir preços com base nos seus dados, mas não substitui orientação contábil ou jurídica profissional.'],
      ].map(([q,a])=>`
        <div class="card" style="cursor:pointer;" onclick="Venturi.toggleFaq(this)">
          <div class="row" style="justify-content:space-between;"><span><b>${q}</b></span><span class="text-secondary faq-icon">${ic('chevron-down')}</span></div>
          <p class="text-secondary t-caption faq-answer" style="display:none; margin-top:10px;">${a}</p>
        </div>`).join('')}
    </div>
  </section>

  <section style="text-align:center; padding:var(--spacing-12) 0;">
    <h2 class="t-h2" style="margin-bottom:var(--spacing-4);">Pronto para organizar seu negócio solo?</h2>
    <a href="#/cadastro" class="btn btn-primary">Começar grátis agora</a>
  </section>

  <footer style="border-top:1px solid var(--color-border-auto); padding-top:var(--spacing-6); text-align:center;" class="text-secondary t-caption">
    Venturi © 2026 · Termos · Privacidade · Contato
  </footer>
  `,
},

{
  path: '/cadastro', section: '2. Páginas Públicas', title: 'Cadastro', access: 'Pública', chrome: 'public', split: true,
  render: () => `
  ${meta('/cadastro', 'Pública')}
  <form id="form-cadastro" onsubmit="Venturi.criarConta(event)" novalidate>
  <p class="form-erro" id="cadastro-erro" role="alert" hidden></p>
  <label class="field"><span class="field-label">Nome completo</span><input class="input" name="nome" autocomplete="name" maxlength="100" required placeholder="Seu nome"></label>
  <label class="field"><span class="field-label">E-mail</span><input class="input" name="email" type="email" autocomplete="email" maxlength="150" required placeholder="voce@email.com"></label>
  <label class="field"><span class="field-label">Senha</span><input class="input" name="senha" type="password" autocomplete="new-password" minlength="8" maxlength="72" required placeholder="Crie uma senha (mínimo 8 caracteres)"></label>
  <label class="field"><span class="field-label">Nicho / área de atuação</span>
    <select class="input" name="nicho"><option value="">Selecione (opcional)</option>${nichoOptions()}</select>
  </label>
  <div class="checkbox-row"><input type="checkbox" id="terms" name="termos" required><label for="terms">Aceito os termos de uso e a política de privacidade</label></div>
  <button type="submit" class="btn btn-primary btn-block" style="margin-top:var(--spacing-4);">Criar conta</button>
  </form>
  <div class="row" style="justify-content:center; margin:var(--spacing-4) 0; color:var(--color-text-secondary-auto); gap:8px;"><div class="hr" style="flex:1;"></div><span class="t-caption">ou</span><div class="hr" style="flex:1;"></div></div>
  <button type="button" class="btn btn-secondary btn-block" onclick="Venturi.aviso('Entrar com Google estará disponível em breve.')">${GOOGLE_ICON} Entrar com Google</button>
  <p class="t-caption text-secondary" style="text-align:center; margin-top:var(--spacing-6);">Já tem conta? <a href="#/login" style="color:var(--color-accent-auto); font-weight:600;">Entrar</a></p>
  `,
},

{
  path: '/login', section: '2. Páginas Públicas', title: 'Login', access: 'Pública', chrome: 'public', split: true,
  render: () => `
  ${meta('/login', 'Pública')}
  <form id="form-login" onsubmit="Venturi.entrar(event)" novalidate>
  <p class="form-erro" id="login-erro" role="alert" hidden></p>
  <label class="field"><span class="field-label">E-mail</span><input class="input" name="email" type="email" autocomplete="email" required placeholder="voce@email.com"></label>
  <label class="field"><span class="field-label">Senha</span><input class="input" name="senha" type="password" autocomplete="current-password" required placeholder="Sua senha"></label>
  <div class="row" style="justify-content:space-between;">
    <div class="checkbox-row"><input type="checkbox" id="remember"><label for="remember">Lembrar de mim</label></div>
    <a href="#/recuperar-senha" class="t-caption" style="color:var(--color-accent-auto);">Esqueci minha senha</a>
  </div>
  <button type="submit" class="btn btn-primary btn-block" style="margin-top:var(--spacing-4);">Entrar</button>
  </form>
  <div class="row" style="justify-content:center; margin:var(--spacing-4) 0; color:var(--color-text-secondary-auto); gap:8px;"><div class="hr" style="flex:1;"></div><span class="t-caption">ou</span><div class="hr" style="flex:1;"></div></div>
  <button type="button" class="btn btn-secondary btn-block" onclick="Venturi.aviso('Entrar com Google estará disponível em breve.')">${GOOGLE_ICON} Entrar com Google</button>
  <p class="t-caption text-secondary only-web" style="text-align:center; margin-top:var(--spacing-6);">Novo por aqui? <a href="#/cadastro" style="color:var(--color-accent-auto); font-weight:600;">Criar conta</a></p>
  <p class="t-caption text-secondary not-web" style="text-align:center; margin-top:var(--spacing-6);">Ainda não tem conta? Crie a sua pelo site do Venturi, no navegador.</p>
  `,
},

{
  path: '/recuperar-senha', section: '2. Páginas Públicas', title: 'Recuperação de Senha', access: 'Pública', chrome: 'public', centered: true,
  render: () => `
  ${meta('/recuperar-senha', 'Pública')}
  <div class="stack" style="gap:var(--spacing-6);">
    <div class="card">
      <div class="t-label text-secondary" style="margin-bottom:8px;">PASSO 1</div>
      <div class="card-title">Informe seu e-mail</div>
      <div class="field"><input class="input" type="email" placeholder="voce@email.com" aria-label="E-mail"></div>
      <button class="btn btn-primary btn-block" onclick="Venturi.aviso('Link de recuperação enviado para o seu e-mail')">Enviar link de recuperação</button>
    </div>
    <div class="card" style="background:var(--color-info-bg-auto); border-color:transparent;">
      <div class="t-label" style="color:var(--color-info-text-auto); margin-bottom:8px;">PASSO 2 · CONFIRMAÇÃO</div>
      <p class="t-body">Enviamos um link para <b>voce@email.com</b>. Verifique sua caixa de entrada.</p>
    </div>
    <div class="card">
      <div class="t-label text-secondary" style="margin-bottom:8px;">PASSO 3 · VIA LINK DO E-MAIL</div>
      <div class="card-title">Defina uma nova senha</div>
      <div class="field"><input class="input" type="password" placeholder="Nova senha" aria-label="Nova senha"></div>
      <div class="field"><input class="input" type="password" placeholder="Confirmar nova senha" aria-label="Confirmar nova senha"></div>
      <button class="btn btn-primary btn-block" onclick="Venturi.aviso('Senha alterada! Entre com a nova senha.'); location.hash='#/login'">Salvar nova senha</button>
    </div>
  </div>
  `,
},

{
  path: '/proposta/:token', section: '2. Páginas Públicas', title: 'Proposta Pública', access: 'Pública, sem login', chrome: 'bare',
  render: () => `
  ${meta('/proposta/:token', 'Pública, sem login')}
  <div class="card" style="max-width:720px;margin:0 auto;">
    <div class="row" style="justify-content:space-between; align-items:flex-start; margin-bottom:var(--spacing-6);">
      <div class="row" style="gap:12px;"><div class="avatar avatar-md">AN</div><div><div class="t-h4">Ana Ferreira Design</div><div class="t-caption text-secondary">CNPJ 00.000.000/0001-00</div></div></div>
      <span class="badge" style="background:var(--color-semantic-proposta-enviada);color:#fff;">Enviada</span>
    </div>
    <div class="t-h3" style="margin-bottom:var(--spacing-4);">Proposta comercial: identidade visual completa</div>
    <div class="table-wrap" style="margin-bottom:var(--spacing-4);"><table class="grid">
      <tr><th>Item</th><th>Qtd</th><th>Valor</th></tr>
      <tr><td>Logotipo + variações</td><td>1</td><td class="mono">R$ 1.800,00</td></tr>
      <tr><td>Manual de marca</td><td>1</td><td class="mono">R$ 900,00</td></tr>
      <tr><td>Templates de redes sociais</td><td>10</td><td class="mono">R$ 700,00</td></tr>
    </table></div>
    <div class="row" style="justify-content:space-between; margin-bottom:var(--spacing-6);">
      <span class="text-secondary">Condições: 50% entrada, 50% na entrega · 15 dias úteis</span>
      <span class="t-h3">R$ 3.400,00</span>
    </div>
    <div class="row" style="gap:var(--spacing-3); margin-bottom:var(--spacing-4);">
      <button class="btn btn-primary" style="flex:1;" onclick="Venturi.aviso('Proposta aceita! Ana Ferreira Design foi avisada.')">Aceitar proposta</button>
      <button class="btn btn-secondary" style="flex:1;" onclick="Venturi.aviso('Proposta recusada. Ana Ferreira Design foi avisada.')">Recusar</button>
    </div>
    <label class="field"><span class="field-label">Assinatura (digite seu nome completo)</span><input class="input" placeholder="Nome completo"></label>
    <button class="btn btn-ghost btn-block" onclick="Venturi.aviso('Download do PDF iniciado')">${ic('download')} Baixar PDF</button>
  </div>
  <p class="t-caption text-secondary" style="text-align:center; margin-top:var(--spacing-6);">Criado com <b>Venturi</b></p>
  `,
},

// ===================== 3. ONBOARDING =====================
{
  path: '/onboarding', section: '3. Onboarding', title: 'Onboarding', access: 'Somente primeira vez', chrome: 'bare',
  render: () => `
  ${meta('/onboarding', 'Somente primeira vez')}
  <div style="max-width:560px;margin:0 auto;">
    <div class="progress" style="margin-bottom:var(--spacing-8);"><span style="width:50%"></span></div>
    <div class="row" style="justify-content:space-between; margin-bottom:var(--spacing-8);">
      ${['Boas-vindas','Nicho','Custos fixos','Primeiro projeto'].map((s,i)=>`<div class="stack" style="align-items:center; gap:4px;"><div class="avatar avatar-sm" style="background:${i<2?'var(--color-brand-cherry)':'var(--color-border-auto)'}; color:${i<2?'#fff':'var(--color-text-secondary-auto)'};">${i+1}</div><span class="t-caption text-secondary">${s}</span></div>`).join('')}
    </div>
    <div class="card">
      <div class="t-label text-secondary" style="margin-bottom:8px;">PASSO 2 DE 4</div>
      <div class="t-h3" style="margin-bottom:var(--spacing-2);">Qual é o seu nicho?</div>
      <p class="text-secondary" style="margin-bottom:var(--spacing-5);">Isso ajuda a Venturi IA a sugerir preços e conteúdo relevantes.</p>
      <label class="field"><span class="field-label">Nicho / área de atuação</span><select class="input">${nichoOptions()}</select></label>
      <label class="field"><span class="field-label">Tipo de serviço/produto</span><input class="input" placeholder="Ex: identidade visual, sites, consultoria..."></label>
      <div class="row" style="justify-content:space-between; margin-top:var(--spacing-6);">
        <button class="btn btn-ghost" onclick="location.hash='#/cadastro'">Voltar</button>
        <button class="btn btn-primary" onclick="Venturi.aviso('Tudo pronto! Boas-vindas ao Venturi.'); location.hash='#/dashboard'">Continuar</button>
      </div>
    </div>
    <p class="t-caption text-secondary" style="text-align:center; margin-top:var(--spacing-4);">Pode pular, mas afeta a qualidade das sugestões da IA.</p>
  </div>
  `,
},

// ===================== 4. MÓDULO ORGANIZAÇÃO =====================
{
  path: '/dashboard', section: '4. Organização', title: 'Dashboard', access: 'Funcionalidade completa', chrome: 'app', module: 'organizacao',
  render: () => `
  ${meta('/app/dashboard', 'Funcionalidade completa')}
  <div class="page-header"><div><div class="t-h3">Dashboard</div><div class="page-sub">Visão 360° do seu negócio</div></div><button class="btn btn-primary hide-app" onclick="Venturi.openFormModal('Novo projeto', novoProjetoModalBody(), 'Criar projeto', 'folder', 'Organize um novo projeto e defina quem cuida dele daqui pra frente.')">+ Novo projeto</button></div>

  ${sectionLabel('VISÃO GERAL')}
  <div class="row" style="gap:var(--spacing-4); flex-wrap:wrap; margin-bottom:var(--spacing-4);">
    ${kpi('Tarefas em aberto','14','+3 essa semana','down')}
    ${kpi('Horas trabalhadas','38h','vs. 42h na semana passada','down')}
    ${kpi('Receita do mês','R$ 8.420','+12% vs. mês anterior','up')}
  </div>
  <div class="card" style="margin-bottom:var(--spacing-8); border-left:3px solid var(--color-brand-matcha);">
    <div class="row" style="gap:8px;">${ic('sparkles', {size:16})}<b>Insight da IA</b></div>
    <p class="text-secondary" style="margin-top:4px;">Você passou 60% do tempo na função Operacional essa semana. Considere delegar tarefas repetitivas para focar em Vendas.</p>
  </div>

  <div class="hide-app">
  ${sectionLabel('DESEMPENHO')}
  <div class="row" style="gap:var(--spacing-4); flex-wrap:wrap; margin-bottom:var(--spacing-8);">
    <div class="card" style="flex:1; min-width:280px;">
      <div class="row" style="justify-content:space-between; align-items:center; margin-bottom:var(--spacing-3);">
        <div class="card-title" style="margin-bottom:0;">Horas por função</div>
        <a href="#/relatorios" class="t-caption" style="color:var(--color-accent-auto); font-weight:600;">Ver relatório completo →</a>
      </div>
      <div class="stack" style="gap:10px;">
        ${Object.entries(FUNCOES).map(([k,h],i)=>`
          <div class="row" style="justify-content:space-between;">
            <span class="funcao-tag"><span class="funcao-dot" style="background:${h.color}"></span>${h.label}</span>
            <span class="t-caption text-secondary">${[38,26,20,16][i]}%</span>
          </div>`).join('')}
      </div>
    </div>
    ${barChart('Receita vs. despesa do mês', [{label:'Receita',value:8420},{label:'Despesas',value:1900},{label:'Lucro',value:6520}], 'R$ ')}
  </div>
  </div>

  ${sectionLabel('ATIVIDADE RECENTE')}
  <div class="row" style="gap:var(--spacing-4); flex-wrap:wrap; align-items:flex-start;">
    <div class="card" style="flex:1; min-width:280px;">
      <div class="card-title">Tarefas com prazo próximo</div>
      <div class="stack" style="gap:10px;">
        <div class="row" style="justify-content:space-between;"><span>Fechar orçamento do cliente Ana</span><span class="badge badge-warning">amanhã</span></div>
        <div class="row" style="justify-content:space-between;"><span>Entregar manual de marca</span><span class="badge badge-warning">3 dias</span></div>
        <div class="row" style="justify-content:space-between;"><span>Revisar planilha DRE</span><span class="badge badge-error">atrasado</span></div>
      </div>
    </div>
    <div class="card" style="flex:1; min-width:280px;">
      <div class="card-title">Últimas propostas</div>
      <div class="stack" style="gap:10px;">
        <div class="row" style="justify-content:space-between;"><span>Ana Ferreira Design</span><span class="badge" style="background:var(--color-semantic-proposta-enviada);color:#fff;">Enviada</span></div>
        <div class="row" style="justify-content:space-between;"><span>Studio Verde</span><span class="badge" style="background:var(--color-semantic-proposta-aceita);color:#fff;">Aceita</span></div>
        <div class="row" style="justify-content:space-between;"><span>Loja Boa Vista</span><span class="badge" style="background:var(--color-semantic-proposta-recusada);color:#fff;">Recusada</span></div>
      </div>
    </div>
  </div>
  `,
},

{
  path: '/projetos', section: '4. Organização', title: 'Projetos', access: 'Funcionalidade completa', chrome: 'app', module: 'organizacao',
  aoAbrir: () => Venturi.carregarProjetos(), // busca os projetos reais na API
  render: () => `
  ${meta('/app/projetos', 'Funcionalidade completa')}
  <div class="page-header"><div><div class="row" style="gap:10px;"><div class="t-h3">Projetos</div>${offlineBadge()}</div><div class="page-sub">Todos os seus projetos</div></div><button class="btn btn-primary hide-app" onclick="Venturi.abrirFormProjeto()">+ Novo projeto</button><button class="btn btn-primary only-app" onclick="Venturi.openFormModal('Tarefa rápida', novaTarefaModalBody('A fazer'), 'Adicionar tarefa', 'list-checks', 'Anote uma tarefa agora e organize depois.')">+ Tarefa rápida</button></div>
  <div class="row hide-app" style="gap:var(--spacing-3); margin-bottom:var(--spacing-5); flex-wrap:wrap;">
    <input class="input" id="proj-busca" style="max-width:260px;" placeholder="Buscar projeto..." aria-label="Buscar projeto" oninput="Venturi.filtrarProjetos()">
    <select class="input" id="proj-status" style="max-width:260px;" aria-label="Filtrar por status" onchange="Venturi.filtrarProjetos()"><option value="">Status: todos (sem arquivados)</option>${Object.entries(STATUS_PROJETO).map(([v, s]) => `<option value="${v}">${s}</option>`).join('')}</select>
    <select class="input" id="proj-funcao" style="max-width:160px;" aria-label="Filtrar por função" onchange="Venturi.filtrarProjetos()"><option value="">Função: todas</option>${Object.entries(FUNCOES).map(([k, h]) => `<option value="${k}">${h.label}</option>`).join('')}</select>
    <div class="row" style="gap:4px; margin-left:auto;">
      <button class="btn btn-ghost btn-sm" id="view-grid-btn" style="background:var(--color-bg-secondary-auto);" onclick="Venturi.setProjView('grid')">${ic('layout-grid', {size:16})} Grade</button>
      <button class="btn btn-ghost btn-sm" id="view-list-btn" onclick="Venturi.setProjView('list')">${ic('list', {size:16})} Lista</button>
    </div>
  </div>
  <div class="grid-auto" id="projetos-grid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr));">
    <p class="text-secondary">Carregando projetos...</p>
  </div>
  `,
},

{
  path: '/projetos/:id/quadro', section: '4. Organização', title: 'Quadro de Tarefas do Projeto', access: 'Funcionalidade completa', chrome: 'app', module: 'organizacao',
  // Projeto real (id da API): cabeçalho e tarefas vêm da API. Ids "1" a "4" = exemplo do protótipo.
  aoAbrir: (params) => { if (!PROJETOS.some(p => p.id === params.id)) Venturi.carregarQuadro(params.id); },
  render: (params) => {
    if (!PROJETOS.some(p => p.id === (params && params.id))) return quadroProjetoReal();
    const proj = PROJETOS.find(p => p.id === (params && params.id)) || PROJETOS[0];
    const col = (label, colorVar, cards) => `
      <div class="kanban-col">
        <div class="kanban-col-head" style="background:${colorVar}; color:#fff; padding:10px 14px; border-radius:var(--borderRadius-md); justify-content:space-between;">
          <span class="t-label" style="color:#fff;">${label}</span>
          <span style="background:rgba(255,255,255,0.28); color:#fff; padding:1px 9px; border-radius:var(--borderRadius-full); font-size:12px; font-weight:600;">${cards.length}</span>
        </div>
        ${cards.map(c => `
          <div class="kanban-card" style="border-left:4px solid ${colorVar};">
            <div class="row" style="justify-content:space-between;">${funcaoTag(c.funcaoKey)}${c.priority ? `<span class="badge badge-error">${c.priority}</span>` : ''}</div>
            <div>${c.title}</div>
            <div class="row" style="color:var(--color-text-secondary-auto); font-size:12px;">
              <span>${c.sub ? `${ic('list-checks', {size:14})} ${c.sub}` : ''}</span>
            </div>
          </div>`).join('')}
        <div class="kanban-add" style="cursor:pointer;" onclick="Venturi.openFormModal('Nova tarefa', novaTarefaModalBody('${label}'), 'Adicionar tarefa', 'list-checks', 'Adicione mais um passo ao projeto e mantenha o quadro em dia.')">+ Adicionar tarefa</div>
      </div>`;
    const TAREFAS = [
      {title:'Fechar orçamento do cliente Ana', funcaoKey:'vendas', status:'A fazer'},
      {title:'Pesquisar referências visuais', funcaoKey:'marketing', status:'A fazer'},
      {title:'Criar variações do logotipo', funcaoKey:'marketing', status:'Em andamento'},
      {title:'Reunião de alinhamento', funcaoKey:'operacional', status:'Em andamento'},
      {title:'Briefing aprovado pelo cliente', funcaoKey:'vendas', status:'Concluído'},
    ];
    return `
    ${meta('/app/projetos/:id/quadro', 'Funcionalidade completa')}
    <div class="page-header">
      <div>
        <div class="row" style="gap:10px; flex-wrap:wrap;">
          <div class="t-h3">${proj.name}</div>
          ${funcaoTag(proj.funcaoKey)}
          ${offlineBadge()}
        </div>
        <div class="page-sub">5 tarefas · atualizado há 2h</div>
      </div>
      <button class="btn btn-accent hide-app" onclick="Venturi.openAI(); Venturi.perguntarIA('Cria as tarefas deste projeto')">${ic('sparkles', {size:16})} Criar tarefas com IA</button>
      <button class="btn btn-primary only-app" onclick="Venturi.openFormModal('Tarefa rápida', novaTarefaModalBody('A fazer'), 'Adicionar tarefa', 'list-checks', 'Anote uma tarefa agora e organize depois.')">+ Tarefa rápida</button>
    </div>
    <div class="app-list only-app">
      ${TAREFAS.map((t, i) => `
        <div class="card app-list-item">
          <div class="app-list-text"><div style="margin-bottom:6px;">${funcaoTag(t.funcaoKey)}</div><div>${t.title}</div></div>
          <select class="input" aria-label="Status de ${t.title}">${['A fazer','Em andamento','Concluído'].map(s => `<option${s === t.status ? ' selected' : ''}>${s}</option>`).join('')}</select>
        </div>`).join('')}
    </div>
    <div class="kanban hide-app">
      ${col('A fazer', 'var(--color-semantic-kanban-a-fazer)', [
        {title:'Fechar orçamento do cliente Ana', funcaoKey:'vendas', priority:'alta', sub:'0/2'},
        {title:'Pesquisar referências visuais', funcaoKey:'marketing', sub:'1/3'},
      ])}
      ${col('Em andamento', 'var(--color-semantic-kanban-em-andamento)', [
        {title:'Criar variações do logotipo', funcaoKey:'marketing', sub:'2/4'},
        {title:'Reunião de alinhamento', funcaoKey:'operacional'},
      ])}
      ${col('Concluído', 'var(--color-semantic-kanban-concluido)', [
        {title:'Briefing aprovado pelo cliente', funcaoKey:'vendas'},
      ])}
    </div>
    `;
  },
},

{
  path: '/planilhas', section: '4. Organização', title: 'Planilhas Inteligentes', access: 'Edição básica (web)', chrome: 'app', module: 'organizacao',
  render: () => `
    ${meta('/app/planilhas', 'Edição básica (web)')}
    <div class="page-header"><div><div class="row" style="gap:10px;"><div class="t-h3">Planilhas Inteligentes</div>${offlineBadge()}</div><div class="page-sub">4 modelos prontos, com fórmulas que calculam sozinhas</div></div>
      <div class="row hide-app" style="gap:8px;"><button class="btn btn-secondary" onclick="Venturi.aviso('Planilha exportada em .xlsx')">${ic('download', {size:16})} Exportar .xlsx</button><button class="btn btn-primary only-desktop" onclick="Venturi.openFormModal('Nova planilha', novaPlanilhaModalBody(), 'Criar planilha', 'file-spreadsheet', 'Comece do zero ou deixe a IA adiantar o trabalho pra você.', Venturi.criarPlanilhaCustom)">+ Nova planilha</button></div>
    </div>
    ${platformNote('only-web', 'Na Web você edita os valores das planilhas. Criar planilhas novas e trabalhar sem internet fica no aplicativo Desktop.')}
    ${platformNote('only-app', 'No celular você vê o resumo das planilhas. Para editar, use a Web ou o Desktop.')}
    <div class="grid-auto only-app" style="grid-template-columns:1fr; gap:var(--spacing-3);">
      ${kpi('Saldo do caixa (Mar)', formatBRL(PLANILHA_FLUXO.receita[2] - PLANILHA_FLUXO.custosFixos[2]), 'Fluxo de Caixa', 'up')}
      ${kpi('Lucro líquido do mês', formatBRL(PLANILHA_DRE.receitaBruta - PLANILHA_DRE.impostos - PLANILHA_DRE.custosFixos - PLANILHA_DRE.custosVariaveis), 'DRE', 'up')}
      ${kpi('Meta de receita', Math.round(PLANILHA_METAS[0].atual / PLANILHA_METAS[0].objetivo * 100) + '%', formatBRL(PLANILHA_METAS[0].atual) + ' de ' + formatBRL(PLANILHA_METAS[0].objetivo), '')}
      ${kpi('Custo por lead', formatBRL(Math.round(PLANILHA_MARKETING.reduce((s, m) => s + m.investimento, 0) / PLANILHA_MARKETING.reduce((s, m) => s + m.leads, 0))), 'Marketing', '')}
    </div>
    <div class="hide-app">
    <div class="tabs" role="tablist" aria-label="Modelo de planilha">
      <button type="button" class="tab active" role="tab" aria-selected="true" aria-controls="pl-fluxo" onclick="Venturi.showTab(this,'pl-fluxo')">Fluxo de Caixa</button>
      <button type="button" class="tab" role="tab" aria-selected="false" aria-controls="pl-dre" onclick="Venturi.showTab(this,'pl-dre')">DRE</button>
      <button type="button" class="tab" role="tab" aria-selected="false" aria-controls="pl-metas" onclick="Venturi.showTab(this,'pl-metas')">Metas</button>
      <button type="button" class="tab" role="tab" aria-selected="false" aria-controls="pl-marketing" onclick="Venturi.showTab(this,'pl-marketing')">Marketing</button>
      ${PLANILHAS_CUSTOM.map(p => `<button type="button" class="tab" role="tab" aria-selected="false" aria-controls="pl-${p.id}" onclick="Venturi.showTab(this,'pl-${p.id}')">${escapeHtml(p.nome)}</button>`).join('')}
    </div>

    <div data-tab-panel="pl-fluxo" id="pl-fluxo" role="tabpanel">
      <p class="text-secondary t-caption" style="margin-bottom:var(--spacing-3);">Entradas e saídas mês a mês: mostra se sobrou ou faltou dinheiro no caixa.</p>
      <div class="formula-bar"><span class="formula-cell">Saldo</span><span class="formula-fx">𝑓x</span><span class="t-mono">Receita − Custos fixos</span></div>
      <div id="pl-fluxo-body">${renderFluxoPanel()}</div>
    </div>

    <div data-tab-panel="pl-dre" id="pl-dre" role="tabpanel" style="display:none;">
      <p class="text-secondary t-caption" style="margin-bottom:var(--spacing-3);">Demonstrativo de Resultado: do faturamento bruto até o lucro que realmente sobra, mês atual.</p>
      <div class="formula-bar"><span class="formula-cell">Lucro líquido</span><span class="formula-fx">𝑓x</span><span class="t-mono">Receita − Impostos − Custos</span></div>
      <div id="pl-dre-body">${renderDrePanel()}</div>
    </div>

    <div data-tab-panel="pl-metas" id="pl-metas" role="tabpanel" style="display:none;">
      <p class="text-secondary t-caption" style="margin-bottom:var(--spacing-3);">Metas do negócio comparadas com o resultado atual. O progresso é recalculado sozinho conforme os outros dados mudam.</p>
      <div class="formula-bar"><span class="formula-cell">Progresso</span><span class="formula-fx">𝑓x</span><span class="t-mono">Atual ÷ Objetivo</span></div>
      <div id="pl-metas-body">${renderMetasPanel()}</div>
    </div>

    <div data-tab-panel="pl-marketing" id="pl-marketing" role="tabpanel" style="display:none;">
      <p class="text-secondary t-caption" style="margin-bottom:var(--spacing-3);">Investimento por canal de divulgação e quantos leads (contatos interessados) cada um trouxe.</p>
      <div class="formula-bar"><span class="formula-cell">Custo/lead</span><span class="formula-fx">𝑓x</span><span class="t-mono">Investimento ÷ Leads</span></div>
      <div id="pl-marketing-body">${renderMarketingPanel()}</div>
    </div>

    ${PLANILHAS_CUSTOM.map(p => `
    <div data-tab-panel="pl-${p.id}" id="pl-${p.id}" role="tabpanel" style="display:none;">
      <p class="text-secondary t-caption" style="margin-bottom:var(--spacing-3);">Planilha criada por você.</p>
      <div id="pl-${p.id}-body">${renderCustomPlanilhaPanel(p.id)}</div>
    </div>
    `).join('')}
    </div>
    `,
},

{
  path: '/relatorios', section: '4. Organização', title: 'Relatórios', access: 'Funcionalidade completa', chrome: 'app', module: 'organizacao',
  render: () => `
  ${meta('/app/relatorios', 'Funcionalidade completa')}
  <div class="page-header"><div><div class="t-h3">Relatórios</div><div class="page-sub">Como seu tempo é investido no negócio</div></div></div>

  <div class="tabs hide-app" role="tablist" aria-label="Tipo de relatório">
    <button type="button" class="tab active" role="tab" aria-selected="true" aria-controls="rel-funcao" onclick="Venturi.showTab(this,'rel-funcao')">Por Função</button>
    <button type="button" class="tab" role="tab" aria-selected="false" aria-controls="rel-tempo" onclick="Venturi.showTab(this,'rel-tempo')">Por Tempo</button>
  </div>

  <div data-tab-panel="rel-funcao" id="rel-funcao" role="tabpanel">
    <div class="card" style="margin-bottom:var(--spacing-6); background:var(--color-bg-secondary-auto);">
      <p class="text-secondary t-caption">${ic('lightbulb', {size:14})} Sem sócio ou equipe, você acumula 4 papéis no seu próprio negócio. O Venturi rotula suas tarefas com uma <b>função</b> (Financeiro, Operacional, Marketing ou Vendas) para mostrar onde seu tempo realmente vai.</p>
    </div>

    ${sectionLabel('SUAS 4 FUNÇÕES')}
    <div class="row" style="gap:var(--spacing-4); flex-wrap:wrap; margin-bottom:var(--spacing-8);">
      ${Object.entries(FUNCOES).map(([k,h],i)=>`
        <div class="card" style="flex:1; min-width:200px; border-top:3px solid ${h.color};">
          <div class="funcao-tag" style="margin-bottom:8px;"><span class="funcao-dot" style="background:${h.color}"></span><b>${h.label}</b></div>
          <div class="t-h3">${[38,26,20,16][i]}%</div>
          <div class="text-secondary t-caption">do tempo essa semana</div>
        </div>`).join('')}
    </div>

    <div class="hide-app">${sectionLabel('DISTRIBUIÇÃO')}</div>
    <div class="row" style="gap:var(--spacing-4); flex-wrap:wrap;">
      <div class="hide-app" style="display:contents;">${donutChart('Horas por função esta semana', Object.entries(FUNCOES).map(([k,h],i)=>({label:h.label, value:[38,26,20,16][i], color:h.color})), {center:'38h'})}</div>
      <div class="card" style="flex:1; min-width:280px; border-left:3px solid var(--color-brand-matcha);">
        <div class="row" style="gap:8px;">${ic('sparkles', {size:16})}<b>Insight da IA</b></div>
        <p class="text-secondary" style="margin-top:4px;">Você está gastando pouco tempo em Vendas (16%). Negócios solo saudáveis costumam reservar ao menos 25%.</p>
      </div>
    </div>
  </div>

  <div data-tab-panel="rel-tempo" id="rel-tempo" role="tabpanel" style="display:none;">
    ${sectionLabel('VISÃO GERAL')}
    <div class="row" style="gap:var(--spacing-4); flex-wrap:wrap; margin-bottom:var(--spacing-8);">
      ${kpi('Total mensal','96h','horas produtivas','up')}
      ${kpi('Tarefas concluídas','18','essa semana','up')}
      ${kpi('Atrasos detectados pela IA','3 tarefas','padrão: sextas à tarde','down')}
    </div>

    ${sectionLabel('HORAS POR DIA')}
    ${barChart('Horas trabalhadas esta semana', [
      {label:'Seg',value:6},{label:'Ter',value:7},{label:'Qua',value:5},{label:'Qui',value:8},
      {label:'Sex',value:4},{label:'Sáb',value:2},{label:'Dom',value:0},
    ], '')}

    ${sectionLabel('POR PROJETO E TAREFA')}
    <div class="table-wrap" style="margin-top:var(--spacing-3);">
      <table class="grid">
        <tr><th>Projeto</th><th>Tarefa</th><th>Horas</th></tr>
        <tr><td>Identidade Visual · Ana Ferreira</td><td>Criar variações do logotipo</td><td class="mono">6h20</td></tr>
        <tr><td>Site Institucional · Studio Verde</td><td>Reunião de alinhamento</td><td class="mono">1h00</td></tr>
        <tr><td>Consultoria financeira</td><td>Revisar planilha DRE</td><td class="mono">3h40</td></tr>
      </table>
    </div>
  </div>
  `,
},

// ===================== 5. MÓDULO PRECIFICAÇÃO =====================
{
  path: '/precificacao/calculadora', section: '5. Precificação', title: 'Calculadora', access: 'Funcionalidade completa', chrome: 'app', module: 'precificacao',
  render: () => {
    const tiers = (min, ideal, premium, idPrefix) => `
      <div class="stack" style="flex:1; min-width:280px; gap:var(--spacing-3);">
        <div class="card" style="border-left:3px solid var(--color-text-secondary-auto);"><div class="t-label text-secondary">MÍNIMO</div><div class="t-h2"${idPrefix ? ` id="${idPrefix}-min"` : ''}>${min}</div></div>
        <div class="card" style="border-left:3px solid var(--color-accent-auto); box-shadow:var(--shadow-brand);"><div class="t-label" style="color:var(--color-accent-auto);">IDEAL</div><div class="t-h2"${idPrefix ? ` id="${idPrefix}-ideal"` : ''}>${ideal}</div></div>
        <div class="card" style="border-left:3px solid var(--color-brand-matcha);"><div class="t-label text-secondary">PREMIUM</div><div class="t-h2"${idPrefix ? ` id="${idPrefix}-premium"` : ''}>${premium}</div></div>
      </div>`;
    const totalFixo = CUSTOS_FIXOS.reduce((s, c) => s + Number(c.valor || 0), 0);
    const semCustos = CUSTOS_FIXOS.length === 0 && CUSTOS_VARIAVEIS.length === 0;
    return `
    ${meta('/app/precificacao/calculadora', 'Funcionalidade completa')}
    <div class="page-header"><div><div class="t-h3"><span class="hide-app">Calculadora de Precificação</span><span class="only-app">Calculadora rápida</span></div><div class="page-sub">Baseada nos custos que você já cadastrou</div></div></div>
    <div class="card" style="background:var(--color-info-bg-auto); border-color:transparent; margin-bottom:var(--spacing-5);">
      <div class="row" style="gap:8px;">${ic('info', {size:16})}<span class="t-caption">${semCustos ? 'Ainda não cadastrou nenhum custo?' : 'Precisa editar seus custos?'} <a href="#/precificacao/custos">Clique aqui</a></span></div>
    </div>
    <div class="tabs hide-app" role="tablist" aria-label="Tipo de cobrança">
      <button type="button" class="tab active" role="tab" aria-selected="true" aria-controls="calc-hora" onclick="Venturi.showTab(this,'calc-hora')">Por hora</button>
      <button type="button" class="tab" role="tab" aria-selected="false" aria-controls="calc-servico" onclick="Venturi.showTab(this,'calc-servico')">Por serviço completo</button>
      <button type="button" class="tab" role="tab" aria-selected="false" aria-controls="calc-produto" onclick="Venturi.showTab(this,'calc-produto')">Por produto físico</button>
    </div>

    <div data-tab-panel="calc-hora" id="calc-hora" role="tabpanel">
      <div class="row" style="gap:var(--spacing-6); flex-wrap:wrap; align-items:flex-start;">
        <div class="card" style="flex:1; min-width:280px;">
          <label class="field"><span class="field-label">Custos fixos mensais (auto)</span><input class="input" value="${formatBRL(totalFixo)}" readonly></label>
          <label class="field"><span class="field-label">Horas disponíveis no mês</span><input class="input" id="calc-hora-horas" value="120"></label>
          <label class="field"><span class="field-label">Margem de lucro</span><input class="input" id="calc-hora-margem" value="30%"></label>
          <button type="button" class="btn btn-primary btn-block" onclick="Venturi.calcularHora()">${ic('calculator', {size:16})} Calcular</button>
          <div class="card" style="background:var(--color-info-bg-auto); border-color:transparent; margin-top:var(--spacing-3);">
            <div class="row" style="gap:8px;">${ic('sparkles', {size:16})}<span class="t-caption">Sugestão da IA: no seu nicho (design), margens de 35 a 45% são comuns.</span></div>
          </div>
        </div>
        ${tiers('R$ 65/h', 'R$ 85/h', 'R$ 110/h', 'calc-hora-tier')}
      </div>
    </div>

    <div data-tab-panel="calc-servico" id="calc-servico" role="tabpanel" style="display:none;">
      <div class="row" style="gap:var(--spacing-6); flex-wrap:wrap; align-items:flex-start;">
        <div class="card" style="flex:1; min-width:280px;">
          <label class="field"><span class="field-label">Custo estimado do serviço (auto)</span><input class="input" value="R$ 900,00" readonly></label>
          <label class="field"><span class="field-label">Prazo de entrega (dias)</span><input class="input" id="calc-servico-prazo" value="15"></label>
          <label class="field"><span class="field-label">Margem de lucro</span><input class="input" id="calc-servico-margem" value="35%"></label>
          <button type="button" class="btn btn-primary btn-block" onclick="Venturi.calcularServico()">${ic('calculator', {size:16})} Calcular</button>
          <div class="card" style="background:var(--color-info-bg-auto); border-color:transparent; margin-top:var(--spacing-3);">
            <div class="row" style="gap:8px;">${ic('sparkles', {size:16})}<span class="t-caption">Sugestão da IA: prazos curtos (menos de 7 dias) suportam até 15% a mais de margem.</span></div>
          </div>
        </div>
        ${tiers('R$ 1.200', 'R$ 1.850', 'R$ 2.400', 'calc-servico-tier')}
      </div>
    </div>

    <div data-tab-panel="calc-produto" id="calc-produto" role="tabpanel" style="display:none;">
      <div class="row" style="gap:var(--spacing-6); flex-wrap:wrap; align-items:flex-start;">
        <div class="card" style="flex:1; min-width:280px;">
          <p class="text-secondary t-caption" style="margin-bottom:var(--spacing-3);">Esses custos variam de produto pra produto — ajuste aqui na hora, sem precisar editar em Custos.</p>
          <label class="field"><span class="field-label">Custo de material</span><input class="input" type="number" min="0" step="0.01" id="calc-produto-material" value="40"></label>
          <label class="field"><span class="field-label">Custo de produção</span><input class="input" type="number" min="0" step="0.01" id="calc-produto-producao" value="25"></label>
          <label class="field"><span class="field-label">Margem de lucro</span><input class="input" id="calc-produto-margem" value="40%"></label>
          <button type="button" class="btn btn-primary btn-block" onclick="Venturi.calcularProduto()">${ic('calculator', {size:16})} Calcular</button>
          <div class="card" style="background:var(--color-info-bg-auto); border-color:transparent; margin-top:var(--spacing-3);">
            <div class="row" style="gap:8px;">${ic('sparkles', {size:16})}<span class="t-caption">Sugestão da IA: produtos físicos no seu nicho vendem bem com margem de 40 a 60%.</span></div>
          </div>
        </div>
        ${tiers('R$ 91', 'R$ 130', 'R$ 175', 'calc-produto-tier')}
      </div>
    </div>
    `;
  },
},

{
  path: '/precificacao/custos', section: '5. Precificação', title: 'Custos do Negócio', access: 'Funcionalidade completa', chrome: 'app', module: 'precificacao',
  render: () => {
    const totalFixo = CUSTOS_FIXOS.reduce((s, c) => s + Number(c.valor || 0), 0);
    const totalVariavel = CUSTOS_VARIAVEIS.reduce((s, c) => s + Number(c.valor || 0), 0);
    const rowActions = (kind, c) => `
      <td class="text-secondary hide-app">
        <button type="button" class="table-icon-btn" onclick="Venturi.editCusto${kind}('${c.id}')" aria-label="Editar ${escapeHtml(c.desc)}">${ic('pencil', {size:14})}</button>
        <button type="button" class="table-icon-btn" onclick="Venturi.deleteCusto${kind}('${c.id}')" aria-label="Excluir ${escapeHtml(c.desc)}">${ic('trash-2', {size:14})}</button>
      </td>`;
    return `
  ${meta('/app/precificacao/custos', 'Funcionalidade completa')}
  <div class="page-header"><div><div class="t-h3">Custos do Negócio</div><div class="page-sub">Alimenta a calculadora e o contexto da IA</div></div><button type="button" class="btn btn-primary only-app" onclick="Venturi.openFormModal('Lançar gasto', custoVariavelModalBody(), 'Lançar gasto', 'wallet', 'Registre um gasto agora, direto do celular.', Venturi.addCustoVariavel)">+ Lançar gasto</button></div>
  <div class="row" style="gap:var(--spacing-4); flex-wrap:wrap; margin-bottom:var(--spacing-5);">
    ${kpi('Total mensal (fixos)', formatBRL(totalFixo), '', '')}
    ${kpi('Custos variáveis (mês)', formatBRL(totalVariavel), 'vinculados a projetos', '')}
  </div>
  <div class="row" style="justify-content:space-between; align-items:center; margin-bottom:8px;">
    <div class="t-label text-secondary">CUSTOS FIXOS</div>
    <button type="button" class="btn btn-primary btn-sm hide-app" onclick="Venturi.openFormModal('Novo custo fixo', custoFixoModalBody(), 'Adicionar custo', 'wallet', 'Um gasto que se repete todo mês, como ferramentas ou contador.', Venturi.addCustoFixo)">+ Adicionar</button>
  </div>
  <div class="table-wrap" style="margin-bottom:var(--spacing-6);">
    <table class="grid">
      <tr><th>Descrição</th><th>Categoria</th><th>Recorrência</th><th>Valor</th><th class="hide-app"></th></tr>
      ${CUSTOS_FIXOS.length ? CUSTOS_FIXOS.map(c => `
      <tr><td>${escapeHtml(c.desc)}</td><td><span class="chip">${escapeHtml(c.categoria)}</span></td><td>${escapeHtml(c.recorrencia)}</td><td class="mono">${formatBRL(c.valor)}</td>${rowActions('Fixo', c)}</tr>
      `).join('') : `<tr><td colspan="5" class="text-secondary">Nenhum custo fixo cadastrado ainda.</td></tr>`}
    </table>
  </div>
  <div class="row" style="justify-content:space-between; align-items:center; margin-bottom:8px;">
    <div class="t-label text-secondary">CUSTOS VARIÁVEIS (por projeto)</div>
    <button type="button" class="btn btn-primary btn-sm hide-app" onclick="Venturi.openFormModal('Novo custo variável', custoVariavelModalBody(), 'Adicionar custo', 'wallet', 'Um gasto que muda de projeto pra projeto, como material ou banco de imagens.', Venturi.addCustoVariavel)">+ Adicionar</button>
  </div>
  <div class="table-wrap">
    <table class="grid">
      <tr><th>Descrição</th><th>Projeto vinculado</th><th>Valor</th><th class="hide-app"></th></tr>
      ${CUSTOS_VARIAVEIS.length ? CUSTOS_VARIAVEIS.map(c => `
      <tr><td>${escapeHtml(c.desc)}</td><td>${escapeHtml(c.projeto)}</td><td class="mono">${formatBRL(c.valor)}</td>${rowActions('Variavel', c)}</tr>
      `).join('') : `<tr><td colspan="4" class="text-secondary">Nenhum custo variável cadastrado ainda.</td></tr>`}
    </table>
  </div>
  `;
  },
},

{
  path: '/precificacao/propostas', section: '5. Precificação', title: 'Funil de Propostas', access: 'Funcionalidade completa', chrome: 'app', module: 'precificacao',
  render: () => {
    const col = (label, key, cards) => `
      <div class="kanban-col">
        <div class="kanban-col-head"><span class="kanban-dot" style="background:${PROPOSTA_COLORS[key]}"></span><span class="t-label">${label}</span><span class="text-secondary t-caption">${cards.length}</span></div>
        ${cards.map(c=>`
          <a class="kanban-card" href="#/precificacao/propostas/${c.id}">
            <div>${c.client}</div>
            <div class="row" style="justify-content:space-between; color:var(--color-text-secondary-auto); font-size:12px;"><span class="mono">${c.value}</span><span>${c.date}</span></div>
          </a>`).join('')}
      </div>`;
    return `
    ${meta('/app/precificacao/propostas', 'Funcionalidade completa')}
    <div class="page-header"><div><div class="t-h3">Funil de Propostas</div><div class="page-sub">Taxa de conversão: 42%</div></div><button class="btn btn-primary hide-app" onclick="Venturi.openFormModal('Nova proposta', novaPropostaModalBody(), 'Criar proposta', 'file-text', 'Adicione um novo negócio ao seu funil de vendas.')">+ Nova proposta</button></div>
    <div class="app-list only-app">
      ${[
        {id:'1', client:'Loja Nova Era', value:'R$ 1.200', status:'Rascunho'},
        {id:'2', client:'Ana Ferreira Design', value:'R$ 3.400', status:'Enviada'},
        {id:'3', client:'Studio Verde', value:'R$ 2.100', status:'Enviada'},
        {id:'4', client:'Café Aroma', value:'R$ 900', status:'Visualizada'},
        {id:'5', client:'Studio Verde', value:'R$ 2.100', status:'Aceita'},
        {id:'6', client:'Loja Boa Vista', value:'R$ 1.500', status:'Recusada'},
      ].map(c => `
        <div class="card app-list-item">
          <a class="app-list-text" href="#/precificacao/propostas/${c.id}"><div>${c.client}</div><div class="t-caption text-secondary mono">${c.value}</div></a>
          <select class="input" aria-label="Status da proposta de ${c.client}">${['Rascunho','Enviada','Visualizada','Aceita','Recusada'].map(s => `<option${s === c.status ? ' selected' : ''}>${s}</option>`).join('')}</select>
        </div>`).join('')}
    </div>
    <div class="row hide-app" style="gap:var(--spacing-3); margin-bottom:var(--spacing-5);">
      <select class="input" style="max-width:180px;" aria-label="Filtrar por período"><option>Período: mês atual</option></select>
      <input class="input" style="max-width:220px;" placeholder="Filtrar por cliente" aria-label="Filtrar por cliente">
    </div>
    <div class="kanban hide-app">
      ${col('Rascunho','rascunho',[{id:'1', client:'Loja Nova Era',value:'R$ 1.200',date:'02/07'}])}
      ${col('Enviada','enviada',[{id:'2', client:'Ana Ferreira Design',value:'R$ 3.400',date:'28/06'},{id:'3', client:'Studio Verde',value:'R$ 2.100',date:'30/06'}])}
      ${col('Visualizada','visualizada',[{id:'4', client:'Café Aroma',value:'R$ 900',date:'01/07'}])}
      ${col('Aceita','aceita',[{id:'5', client:'Studio Verde',value:'R$ 2.100',date:'25/06'}])}
      ${col('Recusada','recusada',[{id:'6', client:'Loja Boa Vista',value:'R$ 1.500',date:'20/06'}])}
    </div>
    `;
  },
},

{
  path: '/precificacao/propostas/:id', section: '5. Precificação', title: 'Editor de Proposta', access: 'Funcionalidade completa', chrome: 'app', module: 'precificacao',
  render: (params) => {
    const d = PROPOSTAS_DETALHE[params && params.id] || PROPOSTAS_DETALHE['1'];
    return `
  ${meta('/app/precificacao/propostas/:id', 'Funcionalidade completa')}
  <div class="page-header"><div><div class="t-h3"><span class="hide-app">Editor de Proposta</span><span class="only-app">Proposta</span></div><div class="page-sub">${d.cliente}</div></div>
    <div class="row" style="gap:8px;"><button class="btn btn-ghost hide-app" onclick="Venturi.aviso('Download do PDF iniciado')">${ic('download', {size:16})} PDF</button><button class="btn btn-secondary hide-app" onclick="Venturi.aviso('Proposta enviada por e-mail para o cliente')">${ic('mail', {size:16})} Enviar por e-mail</button><button class="btn btn-primary" onclick="Venturi.aviso('Link público copiado')">${ic('link', {size:16})} <span class="hide-app">Copiar link público</span><span class="only-app">Compartilhar link</span></button></div>
  </div>
  <div class="card only-app">
    <div class="t-label text-secondary" style="margin-bottom:6px;">CLIENTE</div>
    <div style="margin-bottom:2px;"><b>${d.cliente}</b></div>
    <div class="t-caption text-secondary" style="margin-bottom:var(--spacing-4);">${d.email}</div>
    <div class="table-wrap" style="margin-bottom:var(--spacing-3);"><table class="grid">
      <tr><th>Item</th><th>Qtd</th><th>Valor</th></tr>
      <tr><td>Logotipo + variações</td><td>1</td><td class="mono">1.800</td></tr>
      <tr><td>Manual de marca</td><td>1</td><td class="mono">900</td></tr>
    </table></div>
    <div class="row" style="justify-content:space-between;"><span class="text-secondary">Total</span><b>R$ 2.700,00</b></div>
  </div>
  <div class="row hide-app" style="gap:var(--spacing-6); align-items:flex-start; flex-wrap:wrap;">
    <div class="stack" style="flex:1; min-width:320px; gap:var(--spacing-4);">
      <div class="card">
        <div class="card-title">Dados do cliente</div>
        <label class="field"><span class="field-label">Nome</span><input class="input" value="${d.cliente}"></label>
        <label class="field"><span class="field-label">E-mail</span><input class="input" value="${d.email}"></label>
      </div>
      <div class="card">
        <div class="card-title">Itens da proposta</div>
        <div class="table-wrap"><table class="grid">
          <tr><th>Descrição</th><th>Qtd</th><th>Valor</th></tr>
          <tr><td>Logotipo + variações</td><td>1</td><td class="mono">1.800</td></tr>
          <tr><td>Manual de marca</td><td>1</td><td class="mono">900</td></tr>
        </table></div>
      </div>
      <div class="card">
        <div class="row" style="justify-content:space-between;"><div class="card-title" id="texto-apresentacao-label">Texto de apresentação</div><button class="btn btn-accent btn-sm" onclick="Venturi.gerarTextoProposta(this)">${ic('sparkles', {size:14})} Gerar com IA</button></div>
        <textarea class="input" rows="4" aria-labelledby="texto-apresentacao-label">Olá! Preparei esta proposta pensando em fortalecer o negócio da ${d.cliente}...</textarea>
      </div>
    </div>
    <div class="card" style="flex:1; min-width:280px; background:var(--color-bg-secondary-auto);">
      <div class="t-label text-secondary" style="margin-bottom:8px;">PREVIEW DO PDF</div>
      <div style="background:#fff; border-radius:var(--borderRadius-md); padding:var(--spacing-4); min-height:320px; box-shadow:var(--shadow-sm);">
        <div class="t-h4">Proposta: ${d.cliente}</div>
        <div class="hr"></div>
        <p class="t-caption text-secondary">Total: R$ 2.700,00</p>
      </div>
    </div>
  </div>
  `;
  },
},

// ===================== 6. MÓDULO COMUNIDADE =====================
{
  path: '/comunidade/feed', section: '6. Comunidade', title: 'Feed', access: 'Funcionalidade completa', chrome: 'app', module: 'comunidade',
  render: () => `
  ${meta('/app/comunidade/feed', 'Funcionalidade completa')}
  ${platformNote('only-desktop', 'No Desktop a comunidade é só para leitura. Para publicar e responder, use a Web ou o App.')}
  <div class="row" style="gap:var(--spacing-5); align-items:flex-start; flex-wrap:wrap;">
    <div class="stack" style="width:200px; gap:6px;">
      <div class="t-label text-secondary" style="margin-bottom:4px;">IR PARA O FÓRUM</div>
      <div class="local-nav">
        ${[['financeiro','Financeiro'],['marketing','Marketing'],['juridico','Jurídico'],['tech','Tech'],['geral','Geral']].map(([k,c])=>`<a class="local-nav-item" href="#/comunidade/forum/${k}" style="text-decoration:none;">${c}</a>`).join('')}
      </div>
    </div>
    <div class="stack" style="flex:2; min-width:320px; gap:var(--spacing-4);">
      <div class="row" style="justify-content:space-between;">
        <div class="row" style="gap:8px;" role="group" aria-label="Filtrar por tipo">${['Todos','Post','Dúvida','Parceria','Oportunidade'].map((f,i)=>`<button type="button" class="chip ${i===0?'active':''}" aria-pressed="${i===0}" onclick="Venturi.filterFeed('${f}', this)">${f}</button>`).join('')}</div>
        <button class="btn btn-primary btn-sm hide-desktop" onclick="Venturi.openFormModal('Nova publicação', novaPublicacaoModalBody(), 'Publicar', 'rss', 'Compartilhe uma novidade, dúvida ou oportunidade com a comunidade.')">+ Publicar</button>
      </div>
      <div id="feed-posts" class="stack" style="gap:var(--spacing-4);">
        ${[
          {id:'1', badge:'Dúvida'},
          {id:'2', badge:'Post'},
          {id:'3', badge:'Oportunidade'},
        ].map(f=>{ const p = POSTS[f.id]; return `
          <a class="card" href="#/comunidade/post/${f.id}" data-type="${f.badge}">
            <div class="row" style="justify-content:space-between; margin-bottom:8px;">
              <div class="row" style="gap:8px;"><div class="avatar avatar-sm">${p.avatar}</div><b>${p.author}</b></div>
              <span class="badge badge-info">${f.badge}</span>
            </div>
            <p class="t-body">${p.title}</p>
            <div class="row" style="gap:var(--spacing-4); margin-top:10px; color:var(--color-text-secondary-auto); font-size:13px;"><span style="display:inline-flex;align-items:center;gap:4px;">${ic('heart', {size:14})} ${p.likes}</span><span style="display:inline-flex;align-items:center;gap:4px;">${ic('message-circle', {size:14})} ${(POST_COMMENTS[f.id]||[]).length} comentários</span></div>
          </a>`;}).join('')}
      </div>
    </div>
    <div class="stack" style="width:200px; gap:8px;">
      <div class="t-label text-secondary" style="margin-bottom:4px;">EM DESTAQUE</div>
      ${['Fernanda R.','Diego A.','Carlos M.'].map(n=>`<div class="row" style="gap:8px;"><div class="avatar avatar-sm">${n[0]}</div><span class="t-caption">${n}</span></div>`).join('')}
    </div>
  </div>
  `,
},

{
  path: '/comunidade/forum/:categoria', section: '6. Comunidade', title: 'Fórum por Categoria', access: 'Funcionalidade completa', chrome: 'app', module: 'comunidade',
  render: (params) => {
    const CATS = {
      financeiro: { label: 'Financeiro', desc: 'Tópicos sobre gestão financeira solo' },
      marketing: { label: 'Marketing', desc: 'Divulgação, redes sociais e aquisição de clientes' },
      juridico: { label: 'Jurídico', desc: 'Contratos, MEI e questões legais do dia a dia' },
      tech: { label: 'Tech', desc: 'Ferramentas, automações e stack de trabalho' },
      geral: { label: 'Geral', desc: 'Papo livre entre empreendedores solo' },
    };
    const key = (params && CATS[params.categoria]) ? params.categoria : 'financeiro';
    const cat = CATS[key];
    return `
    ${meta('/app/comunidade/forum/:categoria', 'Funcionalidade completa')}
    ${platformNote('only-desktop', 'No Desktop o fórum é só para leitura. Para criar tópicos, use a Web ou o App.')}
    <div class="page-header"><div><div class="t-h3">Fórum: ${cat.label}</div><div class="page-sub">${cat.desc}</div></div><button class="btn btn-primary hide-desktop" onclick="Venturi.openFormModal('Novo tópico', novoTopicoModalBody(), 'Publicar tópico', 'message-square', 'Compartilhe sua dúvida ou experiência com a comunidade.')">+ Novo tópico</button></div>
    <div class="tabs">
      ${Object.entries(CATS).map(([k,c])=>`<a class="tab ${k===key?'active':''}" href="#/comunidade/forum/${k}">${c.label}</a>`).join('')}
    </div>
    <div class="row" style="gap:var(--spacing-3); margin-bottom:var(--spacing-4);">
      <div role="group" aria-label="Ordenar tópicos" style="display:inline-flex; gap:var(--spacing-2);">
        <button type="button" class="chip active" aria-pressed="true" onclick="Venturi.selectChip(this)">Mais recentes</button>
        <button type="button" class="chip" aria-pressed="false" onclick="Venturi.selectChip(this)">Mais curtidos</button>
      </div>
    </div>
    <div class="stack" style="gap:var(--spacing-3);">
      <a class="card" href="#/comunidade/post/4" style="border-left:3px solid var(--color-brand-matcha);">
        <div class="badge badge-warning" style="margin-bottom:6px;">${ic('pin', {size:12})} Fixado</div>
        <div class="card-title">${POSTS['4'].title}</div>
        <div class="text-secondary t-caption">${(POST_COMMENTS['4']||[]).length} respostas · última em ${POSTS['4'].time}</div>
      </a>
      ${['5','6','7'].map(id=>`
        <a class="card" href="#/comunidade/post/${id}"><div class="card-title">${POSTS[id].title}</div><div class="text-secondary t-caption">${(POST_COMMENTS[id]||[]).length} respostas</div></a>`).join('')}
    </div>
    `;
  },
},

{
  path: '/comunidade/post/:id', section: '6. Comunidade', title: 'Tópico Individual', access: 'Funcionalidade completa', chrome: 'app', module: 'comunidade',
  render: (params) => {
    const id = (params && POSTS[params.id]) ? params.id : '1';
    currentPostId = id;
    if (!POST_COMMENTS[id]) POST_COMMENTS[id] = [];
    const post = POSTS[id];
    return `
  ${meta('/app/comunidade/post/:id', 'Funcionalidade completa')}
  <div class="row" style="gap:var(--spacing-5); align-items:flex-start; flex-wrap:wrap;">
    <div class="stack" style="flex:2; min-width:320px; gap:var(--spacing-4);">
      <div class="card">
        <div class="row" style="gap:8px; margin-bottom:8px;"><div class="avatar avatar-sm">${post.avatar}</div><b>${post.author}</b><span class="t-caption text-secondary">${post.time}</span></div>
        <div class="t-h4" style="margin-bottom:6px;">${post.title}</div>
        <p class="t-body">${post.body}</p>
        <div class="row" style="gap:var(--spacing-4); margin-top:10px; color:var(--color-text-secondary-auto); font-size:13px;">
          <span style="display:inline-flex;align-items:center;gap:4px;">${ic('heart', {size:14})} ${post.likes}</span>
          <span style="display:inline-flex;align-items:center;gap:4px;">${ic('message-circle', {size:14})} ${POST_COMMENTS[id].length} comentários</span>
          <span style="display:inline-flex;align-items:center;gap:4px;">${ic('check', {size:14})} útil para ${post.useful} pessoas</span>
        </div>
      </div>
      ${platformNote('only-desktop', 'No Desktop os tópicos são só para leitura. Para responder, use a Web ou o App.')}
      <div class="row hide-desktop" style="gap:8px; align-items:flex-end;">
        <div class="field" style="flex:1; margin-bottom:0;"><textarea class="input" id="post-reply-textarea" rows="2" placeholder="Escreva uma resposta..." aria-label="Escreva uma resposta" onkeydown="if(event.key==='Enter' && !event.shiftKey){ event.preventDefault(); Venturi.enviarResposta(); }"></textarea></div>
        <button type="button" class="btn btn-primary btn-icon" onclick="Venturi.enviarResposta()" aria-label="Enviar resposta">${ic('send', {size:16})}</button>
      </div>
      <div class="stack" id="post-replies-list" style="gap:var(--spacing-3);">
        ${POST_COMMENTS[id].map(c => renderComment(c)).join('')}
      </div>
    </div>
    <div class="card" style="width:240px;">
      <div class="row" style="gap:8px; margin-bottom:8px;"><div class="avatar avatar-md">${post.avatar}</div><div><b>${post.author}</b></div></div>
      <a class="btn btn-secondary btn-block btn-sm" href="#/comunidade/mensagens">Enviar mensagem</a>
    </div>
  </div>
  `;
  },
},

{
  path: '/comunidade/mensagens', section: '6. Comunidade', title: 'Mensagens Diretas', access: 'Funcionalidade completa', chrome: 'app', module: 'comunidade',
  render: () => {
    const convItem = (key, c, active) => `
      <div class="row" data-conv-item="${key}" style="padding:var(--spacing-3); gap:10px; cursor:pointer; ${active?'background:var(--color-bg-secondary-auto);':''}" onclick="Venturi.openConversation('${key}')">
        <div style="position:relative;"><div class="avatar avatar-md">${c.n[0]}</div>${c.online?`<span style="position:absolute;bottom:0;right:0;width:9px;height:9px;border-radius:50%;background:var(--color-semantic-status-success);border:2px solid #fff;"></span>`:''}</div>
        <div style="flex:1; min-width:0;"><div class="row" style="justify-content:space-between;"><b style="font-size:14px;">${c.n}</b>${c.unread?`<span class="badge" style="background:var(--color-brand-cherry);color:#fff;">${c.unread}</span>`:''}</div><div class="t-caption text-secondary" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${c.last}</div></div>
      </div>`;
    const first = CONVERSATIONS.fernanda;
    currentConvKey = 'fernanda';
    return `
    ${meta('/app/comunidade/mensagens', 'Funcionalidade completa')}
    <div class="card dm-layout" style="display:flex; padding:0; height:520px; overflow:hidden;">
      <div class="dm-list" style="width:260px; border-right:1px solid var(--color-border-auto); display:flex; flex-direction:column;">
        <div style="padding:var(--spacing-3);"><input class="input" placeholder="Buscar usuário..." aria-label="Buscar usuário"></div>
        <div class="stack" style="overflow-y:auto;" id="conv-list">
          ${convItem('fernanda', CONVERSATIONS.fernanda, true)}
          ${convItem('diego', CONVERSATIONS.diego, false)}
          ${convItem('studio', CONVERSATIONS.studio, false)}
        </div>
      </div>
      <div class="dm-chat" style="flex:1; display:flex; flex-direction:column; min-width:0;">
        <div class="row" id="conv-header" style="padding:var(--spacing-3) var(--spacing-4); border-bottom:1px solid var(--color-border-auto); gap:10px;">
          <div class="avatar avatar-md">${first.n[0]}</div><div><b>${first.n}</b><div class="t-caption" style="color:var(--color-semantic-status-success); display:flex; align-items:center; gap:5px;"><span style="width:7px;height:7px;border-radius:50%;background:currentColor;display:inline-block;"></span>online</div></div>
        </div>
        <div class="stack" id="conv-messages" style="flex:1; padding:var(--spacing-4); gap:10px; overflow-y:auto;">
          ${first.messages.map(m=>renderChatMessage(m)).join('')}
        </div>
        <div class="row" style="padding:var(--spacing-3); gap:8px; border-top:1px solid var(--color-border-auto);">
          <div class="attach-wrap only-web">
            <button type="button" class="chat-icon-btn" id="btn-attach" aria-haspopup="menu" aria-expanded="false" aria-label="Anexar" onclick="Venturi.toggleAttachMenu(event)">${ic('paperclip', {size:18})}</button>
            <div class="attach-menu" id="attach-menu" role="menu">
              <button type="button" role="menuitem" onclick="Venturi.openPollModal()">${ic('clipboard-list', {size:16})} Criar enquete</button>
              <button type="button" role="menuitem" onclick="Venturi.openFileAttach()">${ic('file-up', {size:16})} Enviar arquivo</button>
              <button type="button" role="menuitem" onclick="Venturi.openShareContactModal()">${ic('user-plus', {size:16})} Compartilhar conta</button>
            </div>
            <input type="file" id="attach-file-input" style="display:none;" onchange="Venturi.handleFileAttach(event)">
          </div>
          <input class="input" id="dm-input" style="flex:1;" placeholder="Escreva uma mensagem..." aria-label="Escreva uma mensagem">
          <button class="btn btn-primary btn-icon" aria-label="Enviar mensagem" onclick="Venturi.enviarMensagem()">${ic('send', {size:16})}</button>
        </div>
      </div>
    </div>
    `;
  },
},

// ===================== 7. PERFIL E CONFIGURAÇÕES =====================
{
  path: '/perfil/:id', section: '7. Perfil e Configurações', title: 'Perfil Público', access: '', chrome: 'app', module: 'conta',
  render: () => `
  ${meta('/app/perfil/:id', '')}
  <div class="card" style="max-width:640px;">
    <div class="row" style="gap:16px; margin-bottom:var(--spacing-4);">
      <div class="avatar avatar-lg">CM</div>
      <div><div class="t-h3">Carlos M.</div><div class="text-secondary">Consultoria financeira para autônomos</div>
        <div class="row" style="gap:6px; margin-top:6px;"><span class="badge badge-info" style="display:inline-flex;align-items:center;gap:4px;">${ic('heart', {size:12})} 120 curtidas</span><span class="badge badge-neutral">MEI</span></div>
      </div>
      <a class="btn btn-secondary" style="margin-left:auto;" href="#/comunidade/mensagens">Enviar mensagem direta</a>
    </div>
    <div class="hr"></div>
    <div class="t-label text-secondary" style="margin:var(--spacing-4) 0 8px;">POSTS PUBLICADOS</div>
    <div class="stack" style="gap:10px;">
      <div class="card"><b>Como vocês lidam com clientes que pedem desconto...</b><div class="t-caption text-secondary">24 curtidas · 8 comentários</div></div>
      <div class="card"><b>Dicas de reserva de emergência para solo founders</b><div class="t-caption text-secondary">31 curtidas · 12 comentários</div></div>
    </div>
  </div>
  `,
},

{
  path: '/configuracoes', section: '7. Perfil e Configurações', title: 'Configurações da Conta', access: '', chrome: 'app', module: 'conta',
  aoAbrir: () => Venturi.carregarConfiguracoes(), // preenche com os dados reais da API
  render: () => `
  ${meta('/app/configuracoes', '')}
  <div class="page-header"><div class="t-h3">Configurações</div></div>
  <div class="row" style="gap:var(--spacing-6); align-items:flex-start; flex-wrap:wrap;">
    <div class="local-nav" style="width:200px; position:sticky; top:var(--spacing-4);">
      ${[['config-dados','Dados pessoais'],['config-seguranca','Segurança'],['config-preferencias','Preferências'],['config-plano','Plano e uso da IA'],['config-notificacoes','Notificações'],['config-conta','Conta']].map(([id,s],i)=>`<div class="local-nav-item ${i===0?'active':''}" style="cursor:pointer;" onclick="Venturi.scrollToConfigSection('${id}', this)">${s}</div>`).join('')}
    </div>
    <div class="stack" style="flex:1; min-width:320px; gap:var(--spacing-4);">
      <form class="card" id="config-dados" novalidate onsubmit="Venturi.salvarPerfil(event)">
        <div class="card-title">Dados pessoais e do negócio</div>
        <p class="form-erro" id="perfil-erro" role="alert" hidden></p>
        <label class="field"><span class="field-label">Nome</span><input class="input" name="nome" required maxlength="100" autocomplete="name"></label>
        <label class="field"><span class="field-label">Nicho</span><input class="input" name="nicho" maxlength="80" placeholder="Ex.: Design gráfico"></label>
        <label class="field"><span class="field-label">Link da foto (opcional)</span><input class="input" name="avatar_url" type="url" maxlength="255" placeholder="https://..."></label>
        <div class="row" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">Salvar alterações</button></div>
      </form>
      <form class="card" id="config-seguranca" novalidate onsubmit="Venturi.trocarSenha(event)">
        <div class="card-title">Segurança</div>
        <p class="form-erro" id="senha-erro" role="alert" hidden></p>
        <label class="field"><span class="field-label">Senha atual</span><input class="input" name="senhaAtual" type="password" required autocomplete="current-password"></label>
        <label class="field"><span class="field-label">Nova senha</span><input class="input" name="novaSenha" type="password" required minlength="8" maxlength="72" autocomplete="new-password"></label>
        <label class="field"><span class="field-label">Repita a nova senha</span><input class="input" name="novaSenha2" type="password" required minlength="8" maxlength="72" autocomplete="new-password"></label>
        <p class="text-secondary t-caption" style="margin-bottom:var(--spacing-3);">Ao trocar a senha, você sai da conta nos outros aparelhos.</p>
        <div class="row" style="justify-content:flex-end;"><button type="submit" class="btn btn-secondary">Alterar senha</button></div>
      </form>
      <div class="card" id="config-preferencias">
        <div class="card-title">Preferências</div>
        <div class="row" style="justify-content:space-between;"><span>Modo escuro</span><button class="btn btn-ghost btn-sm" onclick="window.Venturi.toggleDark()">${ic('moon', {size:16})} Alternar</button></div>
      </div>
      <div class="card" id="config-plano">
        <div class="row" style="justify-content:space-between;"><div><div class="card-title" id="plano-titulo">Plano atual: ...</div><div class="text-secondary t-caption" id="plano-uso">Carregando...</div></div><button class="btn btn-primary only-web" id="plano-botao" hidden onclick="Venturi.abrirModalPlano()">Assinar Pro</button><button class="btn btn-secondary not-web" onclick="Venturi.aviso('Abrindo o Venturi no navegador...')">${ic('external-link', {size:16})} Gerenciar na Web</button></div>
        <div class="progress" style="margin-top:10px;"><span id="plano-barra" style="width:0%"></span></div>
      </div>
      <div class="card" id="config-notificacoes">
        <div class="card-title">Notificações</div>
        <div class="checkbox-row" style="margin-bottom:8px;"><input type="checkbox" id="notif-email" checked><label for="notif-email">Notificações por e-mail (respostas, mensagens, propostas)</label></div>
        <div class="checkbox-row"><input type="checkbox" id="notif-navegador" checked><label for="notif-navegador"><span class="only-web">Notificações dentro do site</span><span class="only-desktop">Notificações do Windows</span><span class="only-app">Notificações push no celular</span></label></div>
      </div>
      <div class="card" id="config-conta">
        <div class="card-title">Conta</div>
        <p class="text-secondary t-caption" style="margin-bottom:var(--spacing-3);">Excluir sua conta apaga todos os seus dados de forma permanente.</p>
        <button class="btn only-web" style="color:var(--color-semantic-status-error); border:1px solid var(--color-semantic-status-error); background:transparent;" onclick="Venturi.confirmDeleteAccount()">Excluir conta</button>
        <button class="btn btn-secondary not-web" onclick="Venturi.aviso('Abrindo o Venturi no navegador...')">${ic('external-link', {size:16})} Excluir conta pela Web</button>
      </div>
    </div>
  </div>

  <div class="modal-overlay" id="assinar-modal-overlay" style="display:none;" onclick="if(event.target===this) Venturi.fecharModalPlano()">
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="assinar-modal-title" style="max-width:440px;">
      <div class="modal-head" style="border-bottom:none; margin-bottom:var(--spacing-3);">
        <div class="modal-icon">${ic('sparkles')}</div>
        <div class="t-h4 modal-title" id="assinar-modal-title">Assinar o Venturi Pro</div>
        <button type="button" class="modal-close-btn" onclick="Venturi.fecharModalPlano()" aria-label="Fechar">${ic('x')}</button>
      </div>
      <form novalidate onsubmit="Venturi.assinarPro(event)">
        <p class="text-secondary" style="margin-bottom:var(--spacing-3);">Projetos e propostas ilimitados, funil de propostas, PDF sem marca e 60 mensagens de IA por dia.</p>
        <p class="form-erro" id="assinar-erro" role="alert" hidden></p>
        <div class="checkbox-row" style="margin-bottom:8px;"><input type="radio" name="ciclo" id="ciclo-mensal" value="mensal" checked><label for="ciclo-mensal"><b>Mensal</b>: R$ 29,90/mês</label></div>
        <div class="checkbox-row" style="margin-bottom:var(--spacing-3);"><input type="radio" name="ciclo" id="ciclo-anual" value="anual"><label for="ciclo-anual"><b>Anual</b>: R$ 299/ano (2 meses grátis)</label></div>
        <p class="t-caption text-secondary" style="margin-bottom:var(--spacing-3);">${ic('info', {size:14})} Versão de demonstração do TCC: o pagamento é simulado e nenhuma cobrança é feita.</p>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" onclick="Venturi.fecharModalPlano()">Cancelar</button>
          <button type="submit" class="btn btn-primary">Assinar Pro</button>
        </div>
      </form>
    </div>
  </div>

  <div class="modal-overlay" id="free-modal-overlay" style="display:none;" onclick="if(event.target===this) Venturi.fecharModalPlano()">
    <div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="free-modal-title" style="max-width:420px;">
      <div class="modal-head" style="border-bottom:none; margin-bottom:var(--spacing-3);">
        <div class="t-h4 modal-title" id="free-modal-title">Voltar para o plano Free?</div>
        <button type="button" class="modal-close-btn" onclick="Venturi.fecharModalPlano()" aria-label="Fechar">${ic('x')}</button>
      </div>
      <form novalidate onsubmit="Venturi.voltarParaFree(event)">
        <p class="text-secondary" style="margin-bottom:var(--spacing-3);">Nada é apagado. Mas, se você tiver mais de 3 projetos ativos, só vai conseguir criar outro depois de concluir ou arquivar alguns. A IA volta para 20 mensagens por dia.</p>
        <p class="form-erro" id="free-erro" role="alert" hidden></p>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" onclick="Venturi.fecharModalPlano()">Continuar no Pro</button>
          <button type="submit" class="btn btn-secondary">Voltar para o Free</button>
        </div>
      </form>
    </div>
  </div>

  <div class="modal-overlay" id="delete-modal-overlay" style="display:none;" onclick="if(event.target===this) Venturi.closeDeleteModal()">
    <div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-modal-title" style="max-width:420px;">
      <div class="modal-head" style="border-bottom:none; margin-bottom:var(--spacing-3);">
        <div class="modal-icon" style="background:var(--color-semantic-status-error-bg); color:var(--color-semantic-status-error);">${ic('triangle-alert')}</div>
        <div class="t-h4 modal-title" id="delete-modal-title">Excluir sua conta?</div>
        <button type="button" class="modal-close-btn" onclick="Venturi.closeDeleteModal()" aria-label="Fechar">${ic('x')}</button>
      </div>
      <form novalidate onsubmit="Venturi.excluirConta(event)">
      <p class="text-secondary" style="margin-bottom:var(--spacing-2);">Essa ação é permanente. Seus projetos, propostas e dados serão apagados e não poderão ser recuperados.</p>
      <p class="form-erro" id="excluir-erro" role="alert" hidden></p>
      <label class="field"><span class="field-label">Digite sua senha para confirmar</span><input class="input" name="senha" type="password" required autocomplete="current-password"></label>
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" onclick="Venturi.closeDeleteModal()">Cancelar</button>
        <button type="submit" class="btn" style="background:var(--color-semantic-status-error); color:#fff;">Excluir conta</button>
      </div>
      </form>
    </div>
  </div>
  `,
},

];

