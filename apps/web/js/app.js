// ============================================================
// Venturi — router + chrome (navbar / sidebar / drawer / tabbar)
// ============================================================

function pathToRegex(path) {
  const paramNames = [];
  const pattern = path
    .replace(/[.]/g, '\\.')
    .replace(/:([^/]+)/g, (_, name) => { paramNames.push(name); return '([^/]+)'; });
  return { regex: new RegExp('^' + pattern + '$'), paramNames };
}

function sampleRoute(path) {
  return path
    .replace(':id', '1')
    .replace(':token', 'abc123tok')
    .replace(':categoria', 'financeiro');
}

// Finds the page matching the current hash AND extracts named params
// (e.g. '/comunidade/forum/marketing' → { categoria: 'marketing' })
// so a page's render(params) can use them instead of showing static data.
function findPage(hashPath) {
  for (const p of PAGES) {
    const { regex, paramNames } = pathToRegex(p.path);
    const m = hashPath.match(regex);
    if (m) {
      const params = {};
      paramNames.forEach((name, i) => params[name] = m[i + 1]);
      return { page: p, params };
    }
  }
  return { page: PAGES[0], params: {} };
}

function topSection(hashPath) {
  if (hashPath.startsWith('/precificacao')) return 'precificacao';
  if (hashPath.startsWith('/comunidade')) return 'comunidade';
  if (hashPath === '/perfil' || hashPath.startsWith('/perfil/') || hashPath === '/configuracoes') return 'conta';
  return 'organizacao';
}

const els = {};
let currentConvKey = 'fernanda';
let currentPostId = '1';
let planilhaEditing = { fluxo: false, dre: false, metas: false, marketing: false };
let formModalOnSubmit = null;

function renderNavbarRight(page) {
  if (page.chrome === 'public') {
    els.navbarRight.innerHTML = `
      <a href="#/login" class="btn btn-ghost btn-sm on-brand only-web" style="color:#fff;">Entrar</a>
      <a href="#/cadastro" class="btn btn-accent btn-sm only-web">Começar grátis</a>
    `;
    return;
  }
  els.navbarRight.innerHTML = `
    <button type="button" class="navbar-btn-ai" id="ai-btn" aria-label="Venturi IA">${ic('sparkles')}<span class="navbar-btn-ai-label">Venturi IA</span></button>
    <button type="button" class="navbar-icon-btn" aria-label="Notificações" onclick="Venturi.aviso('Ana Ferreira visualizou sua proposta Identidade visual completa')">${ic('bell', {size:18})}<span class="navbar-badge" aria-hidden="true"></span></button>
    <button type="button" class="navbar-icon-btn" id="dark-btn" aria-label="Alternar modo escuro">${ic('moon', {size:18})}</button>
    <div class="navbar-account" id="navbar-account">
      <button type="button" class="avatar avatar-sm" title="Sua conta" id="avatar-btn" aria-haspopup="menu" aria-expanded="false" aria-label="Menu da conta">?</button>
      <div class="account-menu" id="account-menu" role="menu">
        <a href="#/perfil/42" role="menuitem">${ic('user', {size:16})} Perfil público</a>
        <a href="#/configuracoes" role="menuitem">${ic('settings', {size:16})} Configurações</a>
        <div class="hr" style="margin:4px 0;"></div>
        <a href="#/login" class="text-secondary" role="menuitem" onclick="Venturi.sair(event)">${ic('log-out', {size:16})} Sair</a>
      </div>
    </div>
  `;
  atualizarAvatar();
  document.getElementById('ai-btn').addEventListener('click', openAI);
  document.getElementById('dark-btn').addEventListener('click', toggleDark);
  document.getElementById('avatar-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    const menu = document.getElementById('account-menu');
    const isOpen = menu.classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', String(isOpen));
  });
}

function renderSidebar(page, hashPath) {
  if (page.chrome !== 'app' || !page.module) {
    els.sidebar.innerHTML = '';
    els.sidebar.style.display = 'none';
    els.tabbar.classList.remove('enabled');
    document.body.classList.remove('has-tabbar');
    return;
  }
  els.sidebar.style.display = '';
  const mod = MODULES[page.module];
  // "Projetos" also lights up while inside a project's own Quadro de Tarefas,
  // since that page is only ever reached by clicking into a project.
  const isActive = (route) => hashPath === route || (route === '/projetos' && hashPath.startsWith('/projetos/'));
  const moduleGroup = (m) => `
    <div class="sidebar-label">${m.label}</div>
    ${m.items.map(it => `
      <a class="sidebar-item ${isActive(it.route) ? 'active' : ''}" href="#${it.route}">
        <span class="sidebar-icon">${it.icon}</span>${it.label}
      </a>`).join('')}
  `;
  els.sidebar.innerHTML = `
    <div class="sidebar-current-module">${moduleGroup(mod)}</div>
    <div class="sidebar-all-modules">
      ${Object.values(MODULES).map(m => moduleGroup(m)).join('')}
    </div>
  `;
  // mobile tab bar mirrors the current module's items (max 5) — quick
  // shortcuts, while the drawer above covers switching modules entirely.
  els.tabbar.innerHTML = mod.items.slice(0, 5).map(it => `
    <a class="tabbar-item ${isActive(it.route) ? 'active' : ''}" href="#${it.route}">
      <span class="tabbar-icon">${it.icon}</span><span>${it.label}</span>
    </a>`).join('');
  els.tabbar.classList.add('enabled');
  document.body.classList.add('has-tabbar');
}

function renderNavbarModules(page, hashPath) {
  els.navbar.classList.toggle('public', page.chrome === 'public');
  const section = topSection(hashPath);
  els.navbarModules.querySelectorAll('a').forEach(a => {
    a.classList.toggle('active', page.chrome === 'app' && a.dataset.module === section);
  });
  // The hamburger only ever opens the app sidebar, so it has nothing to do
  // (and nothing to show) on public/bare pages — hide it there.
  els.hamburger.classList.toggle('is-hidden', page.chrome !== 'app');
}

// Reveal → 3 glow pulses (fired via CSS animation-iteration-count) → back to
// the wordmark → short pause → repeat. Respects prefers-reduced-motion by
// just revealing once and never looping (no animationend ever fires, so it
// simply stays revealed — no extra motion is introduced for that user).
function scheduleSplitBrandCycle(mark) {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    mark.classList.add('reveal');
    return;
  }
  const glow = mark.querySelector('.split-brand-glow');
  function reveal() {
    mark.classList.add('reveal');
    if (glow) glow.addEventListener('animationend', onPulsesDone, { once: true });
  }
  function onPulsesDone() {
    mark.classList.remove('reveal');
    setTimeout(reveal, 1500);
  }
  setTimeout(reveal, 500);
}

function renderContent(page, params) {
  const html = page.render(params);
  if (page.chrome === 'public' && page.split) {
    els.content.className = 'content public-content';
    els.content.innerHTML = `<div class="split-wrap">
      <div class="split-brand">
        <div style="max-width:360px;">
          <div class="split-brand-mark">
            <span class="split-brand-letters t-h1" style="font-size:40px;" aria-hidden="true">${'VENTURI'.split('').map(l => `<span>${l}</span>`).join('')}</span>
            <span class="sr-only">VENTURI</span>
            <div class="split-brand-glow" aria-hidden="true"></div>
            <svg class="split-brand-svg" viewBox="0 0 100 100" aria-hidden="true">
              <rect x="2" y="2" width="96" height="96" rx="22" fill="#670626"></rect>
              <path class="split-brand-v" d="M25,32 L50,68 L78,32" fill="none" stroke="#bad797" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"></path>
              <path class="split-brand-accent" d="M68,30 L38,72" fill="none" stroke="#2d0210" stroke-width="9" stroke-linecap="round" opacity="0.55"></path>
            </svg>
          </div>
          <p class="t-body-light" style="opacity:.85;margin-top:16px;">"Finalmente uma ferramenta que entende que eu sou a empresa inteira."</p>
        </div>
      </div>
      <div class="split-form">${html}</div>
    </div>`;
    // Plays the logo reveal on its own shortly after the page settles, so
    // people don't need to find/hover the wordmark for it to happen. After
    // the glow's 3 pulses finish, it drops back to the wordmark and loops.
    const mark = els.content.querySelector('.split-brand-mark');
    if (mark) scheduleSplitBrandCycle(mark);
  } else if (page.chrome === 'public' && page.centered) {
    els.content.className = 'content public-content';
    els.content.innerHTML = `<div class="centered-wrap">${html}</div>`;
  } else if (page.chrome === 'public') {
    els.content.className = 'content public-content';
    els.content.innerHTML = `<div class="public-inner">${html}</div>`;
  } else if (page.chrome === 'bare') {
    els.content.className = 'content bare-content';
    els.content.innerHTML = `<div class="bare-inner">${html}</div>`;
  } else {
    els.content.className = 'content' + (page.module ? '' : ' no-sidebar');
    els.content.innerHTML = html;
  }
}

function render() {
  const hashPath = (location.hash.slice(1) || '/').split('?')[0];
  const { page, params } = findPage(hashPath);
  if (PLATFORM !== 'web' && WEB_ONLY_PATHS.indexOf(page.path) >= 0) { location.replace('#/login'); return; }
  // Sem sessão, as telas internas mandam para o Login; com sessão, Login e Cadastro vão para o app.
  if (precisaLogin(page) && !VenturiAPI.logado()) { location.replace('#/login'); return; }
  if ((page.path === '/login' || page.path === '/cadastro') && VenturiAPI.logado()) { location.replace(ROTA_INICIAL); return; }
  document.title = page.title + ' | Venturi';
  renderNavbarModules(page, hashPath);
  renderNavbarRight(page);
  renderSidebar(page, hashPath);
  renderContent(page, params);
  closeSidebarMobile();
  window.scrollTo(0, 0);
  // Move focus to the new page content so keyboard/screen-reader users land
  // somewhere sensible after a route change, instead of staying on a link
  // that no longer exists in the DOM.
  els.content.focus({ preventScroll: true });
  // Lucide icons are inserted as <i data-lucide="..."> placeholders; this
  // swaps every one currently in the DOM for its real inline SVG.
  if (window.lucide) lucide.createIcons();
  // Páginas que buscam dados na API depois de desenhadas
  if (page.aoAbrir) page.aoAbrir(params);
}

// ---------------- Avisos e ações simples do protótipo ----------------
// Mostra uma mensagem curta embaixo da tela (ex.: "Link copiado").
function aviso(msg) {
  let el = document.getElementById('aviso');
  if (!el) { el = document.createElement('div'); el.id = 'aviso'; el.className = 'aviso'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = msg;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(aviso.t); aviso.t = setTimeout(() => el.classList.remove('show'), 2600);
}

// Venturi IA: responde com exemplos prontos (o protótipo não chama IA de verdade).
const RESPOSTAS_IA = [
  [/tarefa/i, 'Pronto! Criei as tarefas na coluna <b>A fazer</b> do projeto atual. Quer que eu defina os prazos?'],
  [/cobrar|pre[cç]o|valor/i, 'Pelos seus custos fixos e pela média do seu nicho, sugiro cobrar <b>R$ 85/hora</b>. Para um logotipo, algo entre <b>R$ 1.500 e R$ 2.200</b>.'],
  [/resumo|dia/i, 'Hoje você tem <b>3 tarefas</b> com prazo, <b>1 proposta</b> aguardando resposta da Ana Ferreira e já registrou <b>2h</b> de trabalho.'],
];
function perguntarIA(texto) {
  const input = document.getElementById('ai-input');
  const t = (texto || (input && input.value) || '').trim();
  if (!t) { if (input) input.focus(); return; }
  if (input && !texto) input.value = '';
  const body = document.getElementById('ai-drawer-body');
  body.insertAdjacentHTML('beforeend', `<div class="chat-bubble me">${escapeHtml(t)}</div>`);
  body.scrollTop = body.scrollHeight;
  const r = RESPOSTAS_IA.find(([re]) => re.test(t));
  setTimeout(() => {
    body.insertAdjacentHTML('beforeend', `<div class="chat-bubble them">${r ? r[1] : 'Entendi! Posso te ajudar com tarefas, preços, planilhas e propostas. Me conta um pouco mais?'}</div>`);
    body.scrollTop = body.scrollHeight;
  }, 600);
}

// Mensagens diretas: envia o texto digitado na conversa aberta.
function enviarMensagem() {
  const input = document.getElementById('dm-input');
  const t = input && input.value.trim();
  if (!t) { if (input) input.focus(); return; }
  const c = CONVERSATIONS[currentConvKey];
  const m = { who: 'me', text: t };
  c.messages.push(m); c.last = t;
  input.value = '';
  const box = document.getElementById('conv-messages');
  box.insertAdjacentHTML('beforeend', renderChatMessage(m));
  box.scrollTop = box.scrollHeight;
}

// ---------------- Login e cadastro (API) ----------------
const ROTA_INICIAL = '#/dashboard';

// Telas marcadas como "Pública" abrem sem login; todas as outras exigem.
function precisaLogin(page) { return !String(page.access || '').startsWith('Pública'); }

function iniciais(nome) {
  const partes = String(nome || '').trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '?';
  return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
}

// Mensagem em português para o primeiro campo inválido do formulário
function mensagemCampo(el) {
  const rotulo = el.closest('.field')?.querySelector('.field-label')?.textContent || 'este campo';
  if (el.validity.valueMissing) return el.type === 'checkbox' ? 'Aceite os termos de uso para continuar.' : `Preencha o campo "${rotulo}".`;
  if (el.validity.typeMismatch && el.type === 'email') return 'Informe um e-mail válido.';
  if (el.validity.typeMismatch && el.type === 'url') return 'Informe um link válido, começando com https://';
  if (el.validity.tooShort && el.type === 'password') return `A senha precisa ter pelo menos ${el.minLength} caracteres.`;
  return el.validationMessage;
}

// Valida o formulário, trava o botão enquanto espera a API e mostra o erro no topo do form.
async function enviarForm(ev, erroId, acao) {
  ev.preventDefault();
  const form = ev.target;
  const erro = document.getElementById(erroId);
  const btn = form.querySelector('button[type="submit"]');
  const mostrarErro = (msg) => { erro.textContent = msg; erro.hidden = !msg; };
  mostrarErro('');

  const invalido = Array.from(form.elements).find((el) => el.willValidate && !el.checkValidity());
  if (invalido) { mostrarErro(mensagemCampo(invalido)); invalido.focus(); return; }

  const textoBtn = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Aguarde...';
  // No plano grátis do Render a API "dorme": a primeira requisição pode levar até 1 min.
  const lento = setTimeout(() => { btn.textContent = 'Conectando ao servidor (pode levar até 1 min)...'; }, 4000);
  try {
    await acao(form.elements);
  } catch (e) {
    mostrarErro(e.message);
  } finally {
    clearTimeout(lento);
    btn.disabled = false;
    btn.textContent = textoBtn;
  }
}

function entrar(ev) {
  return enviarForm(ev, 'login-erro', async (f) => {
    await VenturiAPI.entrar(f.email.value.trim(), f.senha.value);
    location.hash = ROTA_INICIAL;
  });
}

function criarConta(ev) {
  return enviarForm(ev, 'cadastro-erro', async (f) => {
    await VenturiAPI.cadastrar({
      nome: f.nome.value.trim(),
      email: f.email.value.trim(),
      senha: f.senha.value,
      nicho: f.nicho.value || undefined,
    });
    location.hash = PLATFORM === 'web' ? '#/onboarding' : ROTA_INICIAL;
  });
}

function sair(ev) {
  if (ev) ev.preventDefault();
  VenturiAPI.sair();
}

// Atualiza as iniciais do avatar com o usuário guardado
function atualizarAvatar() {
  const btn = document.getElementById('avatar-btn');
  const u = VenturiAPI.usuarioSalvo();
  if (!btn || !u) return;
  btn.textContent = iniciais(u.nome);
  btn.title = u.nome;
}

// "Gerar com IA" no editor de proposta: preenche o texto de apresentação.
function gerarTextoProposta(btn) {
  const ta = btn.closest('.card').querySelector('textarea');
  if (ta) ta.value = 'Olá! Analisei o momento do seu negócio e preparei uma proposta para deixar sua marca mais forte e reconhecível. O pacote inclui logotipo com variações, manual de marca e templates para redes sociais, com entrega em 15 dias úteis.';
  aviso('Texto gerado pela Venturi IA');
}

// ---------------- AI Drawer ----------------
function openAI() {
  els.aiDrawer.classList.add('open');
  els.aiOverlay.classList.add('open');
}
function closeAI() {
  els.aiDrawer.classList.remove('open');
  els.aiOverlay.classList.remove('open');
}

// ---------------- Mobile sidebar ----------------
function openSidebarMobile() {
  els.sidebar.classList.add('open');
  els.sidebarScrim.classList.add('open');
}
function closeSidebarMobile() {
  els.sidebar.classList.remove('open');
  els.sidebarScrim.classList.remove('open');
}

// ---------------- Mensagens: switch active conversation ----------------
function openConversation(key) {
  const c = CONVERSATIONS[key];
  if (!c) return;
  currentConvKey = key;
  document.querySelectorAll('[data-conv-item]').forEach(el => {
    el.style.background = el.dataset.convItem === key ? 'var(--color-bg-secondary-auto)' : '';
  });
  document.getElementById('conv-header').innerHTML = `
    <div class="avatar avatar-md">${c.n[0]}</div>
    <div><b>${c.n}</b><div class="t-caption" style="color:${c.online ? 'var(--color-semantic-status-success)' : 'var(--color-text-secondary-auto)'}; display:flex; align-items:center; gap:5px;">${c.online ? '<span style="width:7px;height:7px;border-radius:50%;background:currentColor;display:inline-block;"></span>online' : 'offline'}</div></div>
  `;
  renderConvMessages();
}

// Redraws the message list of whichever conversation is currently open —
// shared by conversation switching, poll replies, file sends and contact shares.
function renderConvMessages() {
  const c = CONVERSATIONS[currentConvKey];
  if (!c) return;
  const list = document.getElementById('conv-messages');
  if (!list) return;
  list.innerHTML = c.messages.map(renderChatMessage).join('');
  if (window.lucide) lucide.createIcons();
  list.scrollTop = list.scrollHeight;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function formatDatePtBr(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
  return (bytes / 1024 / 1024).toFixed(1) + ' MB';
}

// Renders one chat message — plain text, or one of the special attachment
// types sent via the composer's paperclip menu (poll / file / shared contact).
function renderChatMessage(m) {
  if (m.poll) return renderPollBubble(m);
  if (m.file) {
    return `<div class="chat-bubble ${m.who} file-bubble">
      <div class="file-bubble-icon">${ic('file-text', { size: 18 })}</div>
      <div><b>${escapeHtml(m.file.name)}</b><div class="t-caption text-secondary">${formatBytes(m.file.size)}</div></div>
    </div>`;
  }
  if (m.contact) {
    return `<div class="chat-bubble ${m.who} contact-bubble">
      <span class="avatar avatar-sm">${escapeHtml(m.contact.name[0])}</span>
      <div><b>${escapeHtml(m.contact.name)}</b><div class="t-caption text-secondary">${escapeHtml(m.contact.niche)}</div></div>
      <a class="btn btn-ghost btn-sm" href="#/perfil/42">Ver perfil</a>
    </div>`;
  }
  return `<div class="chat-bubble ${m.who}">${escapeHtml(m.text)}</div>`;
}

function renderPollBubble(m) {
  const p = m.poll;
  let statusHtml;
  if (p.status === 'accepted') {
    statusHtml = `<p class="poll-bubble-result poll-accepted">${ic('circle-check', { size: 14 })} ${m.who === 'them' ? 'Você aceitou' : escapeHtml(p.contactName) + ' aceitou'} — projeto criado em Projetos. <a href="#/projetos">Ver agora</a></p>`;
  } else if (p.status === 'declined') {
    statusHtml = `<p class="poll-bubble-result poll-declined">${ic('circle-x', { size: 14 })} ${m.who === 'them' ? 'Você recusou' : escapeHtml(p.contactName) + ' recusou'} a proposta.</p>`;
  } else {
    statusHtml = `
      <p class="t-caption text-secondary" style="margin:6px 0 8px;">${m.who === 'them' ? 'Aguardando sua resposta' : 'Aguardando resposta de ' + escapeHtml(p.contactName)}</p>
      <div class="poll-bubble-actions">
        <button type="button" class="btn btn-primary btn-sm" onclick="Venturi.respondPoll('${p.id}','accepted')">Aceitar</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="Venturi.respondPoll('${p.id}','declined')">Recusar</button>
      </div>`;
  }
  return `
    <div class="chat-bubble ${m.who} poll-bubble">
      <div class="poll-bubble-head">${ic('clipboard-list', { size: 14 })}<span>Proposta de projeto</span></div>
      <div class="poll-bubble-title">${escapeHtml(p.name)}</div>
      <div class="poll-bubble-meta">${funcaoTag(p.funcaoKey)}${p.prazo ? ' · até ' + formatDatePtBr(p.prazo) : ''}</div>
      ${p.desc ? `<p class="poll-bubble-desc">${escapeHtml(p.desc)}</p>` : ''}
      ${statusHtml}
    </div>`;
}

function respondPoll(pollId, status) {
  const conv = CONVERSATIONS[currentConvKey];
  if (!conv) return;
  const msg = conv.messages.find(m => m.poll && m.poll.id === pollId);
  if (!msg) return;
  msg.poll.status = status;
  if (status === 'accepted') {
    PROJETOS.push({ id: 'p' + Date.now(), name: msg.poll.name, funcaoKey: msg.poll.funcaoKey, progress: 0 });
  }
  renderConvMessages();
}

// ---------------- Composer "+": enquete / arquivo / compartilhar conta ----------------
function toggleAttachMenu(e) {
  if (e) e.stopPropagation();
  const menu = document.getElementById('attach-menu');
  if (!menu) return;
  const isOpen = menu.classList.toggle('open');
  const btn = document.getElementById('btn-attach');
  if (btn) btn.setAttribute('aria-expanded', String(isOpen));
}
function closeAttachMenu() {
  const menu = document.getElementById('attach-menu');
  if (menu) menu.classList.remove('open');
  const btn = document.getElementById('btn-attach');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function openPollModal() {
  closeAttachMenu();
  openFormModal(
    'Nova enquete',
    enqueteModalBody(),
    'Enviar enquete',
    'clipboard-list',
    'Formalize a proposta com quem você está conversando — se a pessoa aceitar, o projeto aparece direto em Projetos.',
    sendPollMessage
  );
}

function sendPollMessage() {
  const nome = document.getElementById('enquete-nome').value.trim();
  if (!nome) return;
  const funcaoKey = document.getElementById('enquete-funcao').value;
  const prazo = document.getElementById('enquete-prazo').value;
  const desc = document.getElementById('enquete-desc').value.trim();
  const conv = CONVERSATIONS[currentConvKey];
  conv.messages.push({ who: 'me', poll: { id: 'poll' + Date.now(), name: nome, funcaoKey, prazo, desc, status: 'pending', contactName: conv.n } });
  conv.last = 'Proposta de projeto: ' + nome;
  renderConvMessages();
}

function openFileAttach() {
  closeAttachMenu();
  const input = document.getElementById('attach-file-input');
  if (input) input.click();
}

function handleFileAttach(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const conv = CONVERSATIONS[currentConvKey];
  conv.messages.push({ who: 'me', file: { name: file.name, size: file.size } });
  conv.last = 'Arquivo: ' + file.name;
  renderConvMessages();
}

function openShareContactModal() {
  closeAttachMenu();
  openFormModal(
    'Compartilhar conta',
    compartilharContaModalBody(),
    'Compartilhar',
    'user-plus',
    'Envie o perfil de outro membro do Venturi direto nesta conversa.',
    sendContactMessage
  );
}

function sendContactMessage() {
  const checked = document.querySelector('input[name="contato-share"]:checked');
  if (!checked) return;
  const conv = CONVERSATIONS[currentConvKey];
  conv.messages.push({ who: 'me', contact: { name: checked.dataset.name, niche: checked.dataset.niche } });
  conv.last = 'Contato: ' + checked.dataset.name;
  renderConvMessages();
}

// ---------------- Generic filter chip (single-select within its own row) ----------------
function selectChip(el) {
  el.parentElement.querySelectorAll('.chip').forEach(c => {
    c.classList.remove('active');
    c.setAttribute('aria-pressed', 'false');
  });
  el.classList.add('active');
  el.setAttribute('aria-pressed', 'true');
}

// ---------------- Feed: filter posts by type ----------------
function filterFeed(type, chipEl) {
  selectChip(chipEl);
  document.querySelectorAll('#feed-posts [data-type]').forEach(card => {
    card.style.display = (type === 'Todos' || card.dataset.type === type) ? '' : 'none';
  });
}

// ---------------- Configurações: delete-account confirmation ----------------
function confirmDeleteAccount() {
  const overlay = document.getElementById('delete-modal-overlay');
  if (overlay) overlay.style.display = 'flex';
}
function closeDeleteModal() {
  const overlay = document.getElementById('delete-modal-overlay');
  if (!overlay) return;
  overlay.style.display = 'none';
  const form = overlay.querySelector('form');
  if (form) { form.reset(); document.getElementById('excluir-erro').hidden = true; }
}

// ---------------- Configurações: dados reais da conta ----------------
// Chamado pelo render() ao abrir /configuracoes (aoAbrir da página).
async function carregarConfiguracoes() {
  const preencher = (u) => {
    const f = document.getElementById('config-dados');
    if (!f || !u) return;
    f.elements.nome.value = u.nome || '';
    f.elements.nicho.value = u.nicho || '';
    f.elements.avatar_url.value = u.avatar_url || '';
  };
  preencher(VenturiAPI.usuarioSalvo()); // mostra na hora o que já está guardado
  preencher(await VenturiAPI.usuarioAtual());

  try {
    const resumo = await VenturiAPI.plano();
    mostrarPlano(resumo);
    // Veio do "Assinar Pro" da página inicial: já abre a janela de assinatura
    if (resumo.plano === 'free' && location.hash.includes('assinar=1')) abrirModalPlano();
  } catch (e) {
    const el = document.getElementById('plano-uso');
    if (el) el.textContent = e.message;
  }
}

// Preenche o cartão "Plano e uso da IA" com { plano, limites, uso } da API
function mostrarPlano({ plano, limites, uso }) {
  const titulo = document.getElementById('plano-titulo');
  if (!titulo) return; // a pessoa já saiu da tela
  const pro = plano !== 'free';
  titulo.textContent = 'Plano atual: ' + (pro ? 'Pro' : 'Free');
  const projetos = limites.projetosAtivos === null ? `${uso.projetosAtivos} projetos ativos`
    : `${uso.projetosAtivos} de ${limites.projetosAtivos} projetos ativos`;
  document.getElementById('plano-uso').textContent =
    `${uso.iaHoje} de ${limites.iaPorDia} mensagens de IA usadas hoje · ${projetos}`;
  document.getElementById('plano-barra').style.width = Math.min(100, Math.round(uso.iaHoje / limites.iaPorDia * 100)) + '%';
  const botao = document.getElementById('plano-botao');
  botao.textContent = pro ? 'Voltar para o Free' : 'Assinar Pro';
  botao.className = 'btn only-web ' + (pro ? 'btn-secondary' : 'btn-primary');
  botao.dataset.plano = plano;
  botao.hidden = false;
}

// ---------------- Plano: assinar Pro / voltar para o Free (pagamento simulado) ----------------
function abrirModalPlano() {
  const pro = document.getElementById('plano-botao')?.dataset.plano === 'pro';
  const overlay = document.getElementById(pro ? 'free-modal-overlay' : 'assinar-modal-overlay');
  if (overlay) overlay.style.display = 'flex';
}
function fecharModalPlano() {
  ['assinar-modal-overlay', 'free-modal-overlay'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });
  ['assinar-erro', 'free-erro'].forEach((id) => { const el = document.getElementById(id); if (el) el.hidden = true; });
}
function assinarPro(ev) {
  return enviarForm(ev, 'assinar-erro', async () => {
    mostrarPlano(await VenturiAPI.mudarPlano('pro'));
    fecharModalPlano();
    aviso('Pronto! Agora você é Pro.');
  });
}
function voltarParaFree(ev) {
  return enviarForm(ev, 'free-erro', async () => {
    mostrarPlano(await VenturiAPI.mudarPlano('free'));
    fecharModalPlano();
    aviso('Você voltou para o plano Free.');
  });
}
// "Assinar Pro" da página inicial: com login vai direto para a assinatura; sem login, para o cadastro.
function assinarProLanding(ev) {
  if (!VenturiAPI.logado()) return; // segue o link normal (#/cadastro)
  ev.preventDefault();
  location.hash = '#/configuracoes?assinar=1';
}

function salvarPerfil(ev) {
  return enviarForm(ev, 'perfil-erro', async (f) => {
    await VenturiAPI.atualizarPerfil({
      nome: f.nome.value.trim(),
      nicho: f.nicho.value.trim() || null,
      avatar_url: f.avatar_url.value.trim() || null,
    });
    atualizarAvatar();
    aviso('Dados salvos');
  });
}

function trocarSenha(ev) {
  return enviarForm(ev, 'senha-erro', async (f) => {
    if (f.novaSenha.value !== f.novaSenha2.value) throw new Error('As duas senhas novas não são iguais.');
    await VenturiAPI.trocarSenha(f.senhaAtual.value, f.novaSenha.value);
    ev.target.reset();
    aviso('Senha alterada');
  });
}

function excluirConta(ev) {
  return enviarForm(ev, 'excluir-erro', async (f) => {
    await VenturiAPI.excluirConta(f.senha.value);
    location.hash = '#/';
    aviso('Sua conta foi excluída');
  });
}

// ---------------- Generic create pop-up (novo projeto / nova tarefa / novo tópico / ...) ----------------
// Most callers don't pass onSubmit — "Criar" just closes the pop-up, there's no
// backend yet. The DM composer's enquete/arquivo/contato flows use it to actually
// write into CONVERSATIONS/PROJETOS before the modal closes.
function openFormModal(title, bodyHtml, submitLabel, iconName, subtitle, onSubmit) {
  document.getElementById('form-modal-title').textContent = title;
  const subtitleEl = document.getElementById('form-modal-subtitle');
  subtitleEl.textContent = subtitle || '';
  subtitleEl.style.display = subtitle ? '' : 'none';
  document.getElementById('form-modal-icon').innerHTML = ic(iconName || 'sparkles');
  document.getElementById('form-modal-body').innerHTML = bodyHtml;
  document.getElementById('form-modal-submit').textContent = submitLabel || 'Criar';
  document.getElementById('form-modal-overlay').style.display = 'flex';
  formModalOnSubmit = typeof onSubmit === 'function' ? onSubmit : null;
  if (window.lucide) lucide.createIcons();
}
// Se o onSubmit for assíncrono (chama a API), espera terminar. Se der erro,
// mostra a mensagem dentro do pop-up e deixa ele aberto para a pessoa corrigir.
async function submitFormModal() {
  if (typeof formModalOnSubmit === 'function') {
    const btn = document.getElementById('form-modal-submit');
    const textoBtn = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Aguarde...';
    try {
      await formModalOnSubmit();
    } catch (e) {
      mostrarErroFormModal(e.message);
      return;
    } finally {
      btn.disabled = false;
      btn.textContent = textoBtn;
    }
  }
  closeFormModal();
}
function mostrarErroFormModal(msg) {
  const body = document.getElementById('form-modal-body');
  let el = body.querySelector('.form-erro');
  if (!el) {
    el = document.createElement('p');
    el.className = 'form-erro';
    el.setAttribute('role', 'alert');
    body.prepend(el);
  }
  el.textContent = msg;
  el.hidden = false;
}
function closeFormModal() {
  document.getElementById('form-modal-overlay').style.display = 'none';
  formModalOnSubmit = null;
}

// ---------------- Custos: adicionar / editar / excluir (fixos e variáveis) ----------------
function addCustoFixo() {
  const desc = document.getElementById('custo-fixo-desc').value.trim();
  if (!desc) return;
  CUSTOS_FIXOS.push({
    id: 'f' + Date.now(),
    desc,
    categoria: document.getElementById('custo-fixo-categoria').value,
    recorrencia: document.getElementById('custo-fixo-recorrencia').value,
    valor: Number(document.getElementById('custo-fixo-valor').value) || 0,
  });
  render();
}
function addCustoVariavel() {
  const desc = document.getElementById('custo-var-desc').value.trim();
  if (!desc) return;
  CUSTOS_VARIAVEIS.push({
    id: 'v' + Date.now(),
    desc,
    projeto: document.getElementById('custo-var-projeto').value,
    valor: Number(document.getElementById('custo-var-valor').value) || 0,
  });
  render();
}
function editCustoFixo(id) {
  const c = CUSTOS_FIXOS.find(x => x.id === id);
  if (!c) return;
  openFormModal('Editar custo fixo', custoFixoModalBody(c), 'Salvar alterações', 'pencil',
    'Atualize os dados desse custo fixo.', () => saveCustoFixoEdit(id));
}
function saveCustoFixoEdit(id) {
  const c = CUSTOS_FIXOS.find(x => x.id === id);
  if (!c) return;
  c.desc = document.getElementById('custo-fixo-desc').value.trim() || c.desc;
  c.categoria = document.getElementById('custo-fixo-categoria').value;
  c.recorrencia = document.getElementById('custo-fixo-recorrencia').value;
  c.valor = Number(document.getElementById('custo-fixo-valor').value) || 0;
  render();
}
function deleteCustoFixo(id) {
  const idx = CUSTOS_FIXOS.findIndex(x => x.id === id);
  if (idx > -1) CUSTOS_FIXOS.splice(idx, 1);
  render();
}
function editCustoVariavel(id) {
  const c = CUSTOS_VARIAVEIS.find(x => x.id === id);
  if (!c) return;
  openFormModal('Editar custo variável', custoVariavelModalBody(c), 'Salvar alterações', 'pencil',
    'Atualize os dados desse custo variável.', () => saveCustoVariavelEdit(id));
}
function saveCustoVariavelEdit(id) {
  const c = CUSTOS_VARIAVEIS.find(x => x.id === id);
  if (!c) return;
  c.desc = document.getElementById('custo-var-desc').value.trim() || c.desc;
  c.projeto = document.getElementById('custo-var-projeto').value;
  c.valor = Number(document.getElementById('custo-var-valor').value) || 0;
  render();
}
function deleteCustoVariavel(id) {
  const idx = CUSTOS_VARIAVEIS.findIndex(x => x.id === id);
  if (idx > -1) CUSTOS_VARIAVEIS.splice(idx, 1);
  render();
}

// ---------------- Calculadora: recalcular as 3 faixas de preço ----------------
// Os campos "(auto)" continuam vindo de Custos; os demais o usuário pode ajustar
// na hora e clicar em Calcular pra ver o Mínimo/Ideal/Premium refletir a mudança.
function parseBRL(str) {
  if (!str) return 0;
  const digits = String(str).replace(/[^\d,]/g, '');
  return parseFloat(digits.replace(',', '.')) || 0;
}

function calcularHora() {
  const custosFixos = parseBRL(document.querySelector('#calc-hora input[readonly]').value);
  const horas = Number(document.getElementById('calc-hora-horas').value) || 1;
  const margem = parseFloat(document.getElementById('calc-hora-margem').value) || 0;
  // Custos fixos ÷ horas por si só rende poucos reais/hora (é só a fatia de
  // ferramentas do preço) — soma-se um valor-base de trabalho pra chegar a uma
  // hora que também remunere o tempo do solo founder, não só as ferramentas.
  const valorBaseTrabalho = 55;
  const custoBase = valorBaseTrabalho + (custosFixos / horas);
  const minimo = custoBase * 1.05;
  const ideal = custoBase * (1 + margem / 100);
  const premium = ideal * 1.3;
  document.getElementById('calc-hora-tier-min').textContent = formatBRL(Math.round(minimo)) + '/h';
  document.getElementById('calc-hora-tier-ideal').textContent = formatBRL(Math.round(ideal)) + '/h';
  document.getElementById('calc-hora-tier-premium').textContent = formatBRL(Math.round(premium)) + '/h';
}

function calcularServico() {
  const custoServico = parseBRL(document.querySelector('#calc-servico input[readonly]').value);
  const margem = parseFloat(document.getElementById('calc-servico-margem').value) || 0;
  const minimo = custoServico * 1.15;
  const ideal = custoServico * (1 + margem / 100);
  const premium = ideal * 1.3;
  document.getElementById('calc-servico-tier-min').textContent = formatBRL(Math.round(minimo));
  document.getElementById('calc-servico-tier-ideal').textContent = formatBRL(Math.round(ideal));
  document.getElementById('calc-servico-tier-premium').textContent = formatBRL(Math.round(premium));
}

function calcularProduto() {
  const material = Number(document.getElementById('calc-produto-material').value) || 0;
  const producao = Number(document.getElementById('calc-produto-producao').value) || 0;
  const margem = parseFloat(document.getElementById('calc-produto-margem').value) || 0;
  const custoTotal = material + producao;
  const minimo = custoTotal * 1.15;
  const ideal = custoTotal * (1 + margem / 100);
  const premium = ideal * 1.3;
  document.getElementById('calc-produto-tier-min').textContent = formatBRL(Math.round(minimo));
  document.getElementById('calc-produto-tier-ideal').textContent = formatBRL(Math.round(ideal));
  document.getElementById('calc-produto-tier-premium').textContent = formatBRL(Math.round(premium));
}

// ---------------- Tópico individual: comentários (responder / curtir / editar / excluir) ----------------
function renderComment(c) {
  const actions = `
    <button type="button" class="comment-action-btn ${c.liked ? 'active' : ''}" onclick="Venturi.toggleLikeComment('${c.id}')">${ic('heart', {size:14})} <span>${c.likes}</span></button>
    <button type="button" class="comment-action-btn" onclick="Venturi.toggleReplyBox('${c.id}')">${ic('reply', {size:14})} Responder</button>
    ${c.mine ? `
    <button type="button" class="comment-action-btn" onclick="Venturi.editComment('${c.id}')">${ic('pencil', {size:14})} Editar</button>
    <button type="button" class="comment-action-btn" onclick="Venturi.deleteComment('${c.id}')">${ic('trash-2', {size:14})} Excluir</button>` : ''}
  `;
  return `
  <div class="card" data-comment-id="${c.id}">
    <div class="row" style="gap:8px; margin-bottom:4px;"><div class="avatar avatar-sm">${escapeHtml(c.avatar)}</div><b>${escapeHtml(c.author)}</b></div>
    <p class="t-body">${escapeHtml(c.text)}</p>
    <div class="row hide-desktop" style="gap:10px; margin-top:6px; flex-wrap:wrap;">${actions}</div>
    <div id="reply-box-${c.id}" style="display:none; margin-top:10px;">
      <div class="row" style="gap:8px; align-items:flex-end;">
        <div class="field" style="flex:1; margin-bottom:0;"><textarea class="input" id="reply-input-${c.id}" rows="2" placeholder="Escreva uma resposta para ${escapeHtml(c.author)}..." aria-label="Responder a ${escapeHtml(c.author)}"></textarea></div>
        <button type="button" class="btn btn-primary btn-icon" onclick="Venturi.enviarRespostaComentario('${c.id}')" aria-label="Enviar resposta">${ic('send', {size:16})}</button>
      </div>
    </div>
    ${c.replies && c.replies.length ? `
    <div class="stack" style="gap:8px; margin-top:10px; padding-left:var(--spacing-4); border-left:2px solid var(--color-border-auto);">
      ${c.replies.map(r => renderComment(r)).join('')}
    </div>` : ''}
  </div>`;
}

function renderPostComments() {
  const list = document.getElementById('post-replies-list');
  if (!list) return;
  const comments = POST_COMMENTS[currentPostId] || [];
  list.innerHTML = comments.map(c => renderComment(c)).join('');
  if (window.lucide) lucide.createIcons();
}

function findCommentById(id, list) {
  for (const c of list) {
    if (c.id === id) return c;
    if (c.replies && c.replies.length) {
      const found = findCommentById(id, c.replies);
      if (found) return found;
    }
  }
  return null;
}

function removeCommentById(id, list) {
  const idx = list.findIndex(c => c.id === id);
  if (idx > -1) { list.splice(idx, 1); return true; }
  for (const c of list) {
    if (c.replies && c.replies.length && removeCommentById(id, c.replies)) return true;
  }
  return false;
}

function enviarResposta() {
  const ta = document.getElementById('post-reply-textarea');
  const text = ta.value.trim();
  if (!text) return;
  if (!POST_COMMENTS[currentPostId]) POST_COMMENTS[currentPostId] = [];
  POST_COMMENTS[currentPostId].push({ id: 'c' + Date.now(), author: 'Carlos M.', avatar: 'CM', text, mine: true, likes: 0, liked: false, replies: [] });
  ta.value = '';
  renderPostComments();
}

function toggleReplyBox(id) {
  const box = document.getElementById(`reply-box-${id}`);
  if (!box) return;
  const opening = box.style.display === 'none';
  box.style.display = opening ? 'block' : 'none';
  if (opening) {
    const input = document.getElementById(`reply-input-${id}`);
    if (input) input.focus();
  }
}

function enviarRespostaComentario(parentId) {
  const input = document.getElementById(`reply-input-${parentId}`);
  const text = input.value.trim();
  if (!text) return;
  const parent = findCommentById(parentId, POST_COMMENTS[currentPostId] || []);
  if (!parent) return;
  parent.replies.push({ id: 'c' + Date.now(), author: 'Carlos M.', avatar: 'CM', text, mine: true, likes: 0, liked: false, replies: [] });
  renderPostComments();
}

function toggleLikeComment(id) {
  const c = findCommentById(id, POST_COMMENTS[currentPostId] || []);
  if (!c) return;
  c.liked = !c.liked;
  c.likes += c.liked ? 1 : -1;
  renderPostComments();
}

function editCommentModalBody(c) {
  return `<label class="field"><span class="field-label">Seu comentário</span><textarea class="input" rows="4" id="edit-comment-text">${escapeHtml(c.text)}</textarea></label>`;
}

function editComment(id) {
  const c = findCommentById(id, POST_COMMENTS[currentPostId] || []);
  if (!c || !c.mine) return;
  openFormModal('Editar comentário', editCommentModalBody(c), 'Salvar', 'pencil',
    'Atualize o que você escreveu.', () => saveCommentEdit(id));
}

function saveCommentEdit(id) {
  const c = findCommentById(id, POST_COMMENTS[currentPostId] || []);
  if (!c) return;
  c.text = document.getElementById('edit-comment-text').value.trim() || c.text;
  renderPostComments();
}

function deleteComment(id) {
  removeCommentById(id, POST_COMMENTS[currentPostId] || []);
  renderPostComments();
}

// ---------------- Configurações: navegação lateral por seção ----------------
function scrollToConfigSection(id, el) {
  const target = document.getElementById(id);
  if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  document.querySelectorAll('.local-nav .local-nav-item').forEach(i => i.classList.remove('active'));
  if (el) el.classList.add('active');
}

// ---------------- Planilhas: editar/salvar com recálculo ao vivo ----------------
function editButton(tab) {
  return `<button type="button" class="btn btn-secondary btn-sm" onclick="Venturi.toggleEditPlanilha('${tab}')">${ic('pencil', {size:14})} Editar</button>`;
}
function saveCancelButtons(tab) {
  return `
    <button type="button" class="btn btn-ghost btn-sm" onclick="Venturi.cancelarPlanilha('${tab}')">Cancelar</button>
    <button type="button" class="btn btn-primary btn-sm" onclick="Venturi.salvarPlanilha('${tab}')">${ic('check', {size:14})} Salvar</button>
  `;
}
function planilhaToolbar(tab) {
  const editing = planilhaEditing[tab];
  return `<div class="row" style="justify-content:flex-end; margin-bottom:8px; gap:8px;">${editing ? saveCancelButtons(tab) : editButton(tab)}</div>`;
}

function renderFluxoPanel() {
  const editing = planilhaEditing.fluxo;
  const d = PLANILHA_FLUXO;
  return `
    ${planilhaToolbar('fluxo')}
    <div class="table-wrap" style="margin-bottom:var(--spacing-3);">
      <table class="grid">
        <tr><th>Categoria</th>${d.meses.map(m => `<th>${m}</th>`).join('')}</tr>
        <tr><td>Receita</td>${d.meses.map((_, i) => `<td class="mono">${editing ? `<input type="number" class="input planilha-cell-input" id="fluxo-receita-${i}" value="${d.receita[i]}" oninput="Venturi.recalcFluxo()">` : numBR(d.receita[i])}</td>`).join('')}</tr>
        <tr><td>Custos fixos</td>${d.meses.map((_, i) => `<td class="mono">${editing ? `<input type="number" class="input planilha-cell-input" id="fluxo-custos-${i}" value="${d.custosFixos[i]}" oninput="Venturi.recalcFluxo()">` : numBR(d.custosFixos[i])}</td>`).join('')}</tr>
        <tr class="computed"><td>Saldo</td>${d.meses.map((_, i) => `<td class="mono" id="fluxo-saldo-${i}">${numBR(d.receita[i] - d.custosFixos[i])}</td>`).join('')}</tr>
      </table>
    </div>
    ${calcHint('Saldo', 'Receita menos custos fixos do mesmo mês', '=SOMA(Receita) - SOMA(CustosFixos)')}
  `;
}
function recalcFluxo() {
  PLANILHA_FLUXO.meses.forEach((_, i) => {
    const receita = Number(document.getElementById(`fluxo-receita-${i}`).value) || 0;
    const custos = Number(document.getElementById(`fluxo-custos-${i}`).value) || 0;
    document.getElementById(`fluxo-saldo-${i}`).textContent = numBR(receita - custos);
  });
}
function salvarFluxo() {
  PLANILHA_FLUXO.meses.forEach((_, i) => {
    PLANILHA_FLUXO.receita[i] = Number(document.getElementById(`fluxo-receita-${i}`).value) || 0;
    PLANILHA_FLUXO.custosFixos[i] = Number(document.getElementById(`fluxo-custos-${i}`).value) || 0;
  });
}

function renderDrePanel() {
  const editing = planilhaEditing.dre;
  const d = PLANILHA_DRE;
  const lucro = d.receitaBruta - d.impostos - d.custosFixos - d.custosVariaveis;
  const row = (label, id, val, negative) => `
    <tr><td>${label}</td><td class="mono">${editing
      ? `<input type="number" class="input planilha-cell-input" id="${id}" value="${val}" oninput="Venturi.recalcDre()">`
      : (negative ? '-' : '') + numBR(val)}</td></tr>`;
  return `
    ${planilhaToolbar('dre')}
    <div class="table-wrap" style="margin-bottom:var(--spacing-3);">
      <table class="grid">
        <tr><th>Demonstrativo (mês atual)</th><th>Valor</th></tr>
        ${row('Receita bruta', 'dre-receita', d.receitaBruta, false)}
        ${row('Impostos (Simples/MEI)', 'dre-impostos', d.impostos, true)}
        ${row('Custos fixos', 'dre-custosfixos', d.custosFixos, true)}
        ${row('Custos variáveis', 'dre-custosvar', d.custosVariaveis, true)}
        <tr class="computed"><td>Lucro líquido</td><td class="mono" id="dre-lucro">${numBR(lucro)}</td></tr>
      </table>
    </div>
    ${calcHint('Lucro líquido', 'receita bruta menos impostos, custos fixos e variáveis', '=Receita - Impostos - CustosFixos - CustosVariaveis')}
  `;
}
function recalcDre() {
  const receita = Number(document.getElementById('dre-receita').value) || 0;
  const impostos = Number(document.getElementById('dre-impostos').value) || 0;
  const custosFixos = Number(document.getElementById('dre-custosfixos').value) || 0;
  const custosVar = Number(document.getElementById('dre-custosvar').value) || 0;
  document.getElementById('dre-lucro').textContent = numBR(receita - impostos - custosFixos - custosVar);
}
function salvarDre() {
  PLANILHA_DRE.receitaBruta = Number(document.getElementById('dre-receita').value) || 0;
  PLANILHA_DRE.impostos = Number(document.getElementById('dre-impostos').value) || 0;
  PLANILHA_DRE.custosFixos = Number(document.getElementById('dre-custosfixos').value) || 0;
  PLANILHA_DRE.custosVariaveis = Number(document.getElementById('dre-custosvar').value) || 0;
}

function renderMetasPanel() {
  const editing = planilhaEditing.metas;
  return `
    ${planilhaToolbar('metas')}
    <div class="table-wrap" style="margin-bottom:var(--spacing-3);">
      <table class="grid">
        <tr><th>Meta</th><th>Atual</th><th>Objetivo</th><th>Progresso</th></tr>
        ${PLANILHA_METAS.map((m, i) => {
          const pct = m.objetivo ? Math.round(m.atual / m.objetivo * 100) : 0;
          const fmt = v => m.moeda ? formatBRL(v) : String(v);
          return `
          <tr>
            <td>${escapeHtml(m.label)}</td>
            <td class="mono">${editing ? `<input type="number" class="input planilha-cell-input" id="metas-atual-${i}" value="${m.atual}" oninput="Venturi.recalcMetas()">` : fmt(m.atual)}</td>
            <td class="mono">${editing ? `<input type="number" class="input planilha-cell-input" id="metas-objetivo-${i}" value="${m.objetivo}" oninput="Venturi.recalcMetas()">` : fmt(m.objetivo)}</td>
            <td style="min-width:140px;">
              <div class="row" style="gap:8px;">
                <div class="progress" style="flex:1;"><span id="metas-bar-${i}" style="width:${pct}%"></span></div>
                <span class="t-caption text-secondary" id="metas-pct-${i}">${pct}%</span>
              </div>
            </td>
          </tr>`;
        }).join('')}
      </table>
    </div>
    ${calcHint('Progresso', 'valor atual dividido pelo objetivo da meta', '=Atual / Objetivo')}
  `;
}
function recalcMetas() {
  PLANILHA_METAS.forEach((m, i) => {
    const atual = Number(document.getElementById(`metas-atual-${i}`).value) || 0;
    const objetivo = Number(document.getElementById(`metas-objetivo-${i}`).value) || 0;
    const pct = objetivo ? Math.round(atual / objetivo * 100) : 0;
    document.getElementById(`metas-bar-${i}`).style.width = pct + '%';
    document.getElementById(`metas-pct-${i}`).textContent = pct + '%';
  });
}
function salvarMetas() {
  PLANILHA_METAS.forEach((m, i) => {
    m.atual = Number(document.getElementById(`metas-atual-${i}`).value) || 0;
    m.objetivo = Number(document.getElementById(`metas-objetivo-${i}`).value) || 0;
  });
}

function renderMarketingPanel() {
  const editing = planilhaEditing.marketing;
  const totalInv = PLANILHA_MARKETING.reduce((s, c) => s + Number(c.investimento || 0), 0);
  const totalLeads = PLANILHA_MARKETING.reduce((s, c) => s + Number(c.leads || 0), 0);
  const totalCusto = totalLeads ? totalInv / totalLeads : 0;
  const fmtMoney = v => v.toLocaleString('pt-BR', {minimumFractionDigits:2, maximumFractionDigits:2});
  return `
    ${planilhaToolbar('marketing')}
    <div class="table-wrap" style="margin-bottom:var(--spacing-3);">
      <table class="grid">
        <tr><th>Canal</th><th>Investimento</th><th>Leads gerados</th><th>Custo/lead</th></tr>
        ${PLANILHA_MARKETING.map((c, i) => {
          const custoLead = c.leads ? c.investimento / c.leads : 0;
          return `
          <tr>
            <td>${escapeHtml(c.canal)}</td>
            <td class="mono">${editing ? `<input type="number" class="input planilha-cell-input" id="mkt-inv-${i}" value="${c.investimento}" oninput="Venturi.recalcMarketing()">` : numBR(c.investimento)}</td>
            <td class="mono">${editing ? `<input type="number" class="input planilha-cell-input" id="mkt-leads-${i}" value="${c.leads}" oninput="Venturi.recalcMarketing()">` : c.leads}</td>
            <td class="mono" id="mkt-custolead-${i}">${fmtMoney(custoLead)}</td>
          </tr>`;
        }).join('')}
        <tr class="computed"><td>Total</td><td class="mono" id="mkt-total-inv">${numBR(totalInv)}</td><td id="mkt-total-leads">${totalLeads}</td><td class="mono" id="mkt-total-custolead">${fmtMoney(totalCusto)}</td></tr>
      </table>
    </div>
    ${calcHint('Custo/lead', 'investimento do canal dividido pelos leads que ele gerou', '=Investimento / Leads')}
  `;
}
function recalcMarketing() {
  let totalInv = 0, totalLeads = 0;
  const fmtMoney = v => v.toLocaleString('pt-BR', {minimumFractionDigits:2, maximumFractionDigits:2});
  PLANILHA_MARKETING.forEach((c, i) => {
    const inv = Number(document.getElementById(`mkt-inv-${i}`).value) || 0;
    const leads = Number(document.getElementById(`mkt-leads-${i}`).value) || 0;
    const custoLead = leads ? inv / leads : 0;
    document.getElementById(`mkt-custolead-${i}`).textContent = fmtMoney(custoLead);
    totalInv += inv; totalLeads += leads;
  });
  document.getElementById('mkt-total-inv').textContent = numBR(totalInv);
  document.getElementById('mkt-total-leads').textContent = totalLeads;
  document.getElementById('mkt-total-custolead').textContent = fmtMoney(totalLeads ? totalInv / totalLeads : 0);
}
function salvarMarketing() {
  PLANILHA_MARKETING.forEach((c, i) => {
    c.investimento = Number(document.getElementById(`mkt-inv-${i}`).value) || 0;
    c.leads = Number(document.getElementById(`mkt-leads-${i}`).value) || 0;
  });
}

const PLANILHA_RENDERERS = { fluxo: renderFluxoPanel, dre: renderDrePanel, metas: renderMetasPanel, marketing: renderMarketingPanel };
const PLANILHA_SAVERS = { fluxo: salvarFluxo, dre: salvarDre, metas: salvarMetas, marketing: salvarMarketing };

function refreshPlanilhaPanel(tab) {
  const body = document.getElementById(`pl-${tab}-body`);
  if (!body) return;
  const renderer = PLANILHA_RENDERERS[tab] || (() => renderCustomPlanilhaPanel(tab));
  body.innerHTML = renderer();
  if (window.lucide) lucide.createIcons();
}

function toggleEditPlanilha(tab) {
  planilhaEditing[tab] = true;
  refreshPlanilhaPanel(tab);
}
function cancelarPlanilha(tab) {
  planilhaEditing[tab] = false;
  refreshPlanilhaPanel(tab);
}
function salvarPlanilha(tab) {
  const saver = PLANILHA_SAVERS[tab] || (() => salvarCustomPlanilha(tab));
  saver();
  planilhaEditing[tab] = false;
  refreshPlanilhaPanel(tab);
}

// ---------------- Planilhas criadas do zero (pop-up "Nova planilha" > "Em branco") ----------------
function toggleNovaPlanilhaCustom(modelo) {
  const box = document.getElementById('nova-planilha-custom-fields');
  if (box) box.style.display = modelo === 'Em branco' ? 'block' : 'none';
}

function criarPlanilhaCustom() {
  const modelo = document.getElementById('nova-planilha-modelo').value;
  if (modelo !== 'Em branco') return; // outros modelos continuam de exemplo, como o resto dos "+" do app
  const nome = document.getElementById('nova-planilha-nome').value.trim() || 'Planilha sem nome';
  const colunasRaw = document.getElementById('nova-planilha-colunas').value.trim();
  const linhasRaw = document.getElementById('nova-planilha-linhas').value.trim();
  if (!colunasRaw || !linhasRaw) return;
  const colunas = colunasRaw.split(',').map(c => c.trim()).filter(Boolean);
  const linhas = linhasRaw.split('\n').map(l => l.trim()).filter(Boolean).map(line => {
    const cells = line.split(',').map(c => c.trim());
    while (cells.length < colunas.length) cells.push('');
    return cells.slice(0, colunas.length);
  });
  if (!colunas.length || !linhas.length) return;
  const id = 'custom' + Date.now();
  PLANILHAS_CUSTOM.push({ id, nome, colunas, linhas });
  render();
  const btn = document.querySelector(`[aria-controls="pl-${id}"]`);
  if (btn) showTab(btn, `pl-${id}`);
}

function renderCustomPlanilhaPanel(id) {
  const p = PLANILHAS_CUSTOM.find(x => x.id === id);
  if (!p) return '<p class="text-secondary">Esta planilha foi excluída.</p>';
  const editing = planilhaEditing[id];
  return `
    <div class="row" style="justify-content:flex-end; margin-bottom:8px; gap:8px;">
      ${editing ? saveCancelButtons(id) : editButton(id)}
      <button type="button" class="btn btn-ghost btn-sm" onclick="Venturi.excluirPlanilhaCustom('${id}')">${ic('trash-2', {size:14})} Excluir planilha</button>
    </div>
    <div class="table-wrap">
      <table class="grid">
        <tr>${p.colunas.map(c => `<th>${escapeHtml(c)}</th>`).join('')}</tr>
        ${p.linhas.map((linha, ri) => `
        <tr>${linha.map((val, ci) => `<td>${editing ? `<input type="text" class="input planilha-cell-input" style="text-align:left;" id="custom-${id}-${ri}-${ci}" value="${escapeHtml(val)}">` : escapeHtml(val)}</td>`).join('')}</tr>
        `).join('')}
      </table>
    </div>
  `;
}
function salvarCustomPlanilha(id) {
  const p = PLANILHAS_CUSTOM.find(x => x.id === id);
  if (!p) return;
  p.linhas.forEach((linha, ri) => {
    linha.forEach((_, ci) => {
      const input = document.getElementById(`custom-${id}-${ri}-${ci}`);
      if (input) linha[ci] = input.value;
    });
  });
}
function excluirPlanilhaCustom(id) {
  const idx = PLANILHAS_CUSTOM.findIndex(x => x.id === id);
  if (idx > -1) PLANILHAS_CUSTOM.splice(idx, 1);
  delete planilhaEditing[id];
  render();
}

// ---------------- Projetos: grid / list view toggle ----------------
function setProjView(mode) {
  const grid = document.getElementById('projetos-grid');
  if (!grid) return;
  grid.style.gridTemplateColumns = mode === 'list' ? '1fr' : 'repeat(auto-fill,minmax(240px,1fr))';
  const gridBtn = document.getElementById('view-grid-btn');
  const listBtn = document.getElementById('view-list-btn');
  gridBtn.style.background = mode === 'grid' ? 'var(--color-bg-secondary-auto)' : 'transparent';
  listBtn.style.background = mode === 'list' ? 'var(--color-bg-secondary-auto)' : 'transparent';
}

// ---------------- Projetos (dados reais da API) ----------------
let projetosCarregados = []; // o que veio de GET /projetos (os filtros trabalham em cima disso)
let chapeusDoUsuario = [];   // [{ id, tipo }] de GET /chapeus, para escolher a função
let projetoAtual = null;     // projeto aberto no quadro

// Data "AAAA-MM-DD" → "DD/MM/AAAA"
function dataBR(d) {
  if (!d) return '';
  const [a, m, dia] = String(d).slice(0, 10).split('-');
  return `${dia}/${m}/${a}`;
}

function funcaoTagOuNada(tipo) {
  return FUNCOES[tipo] ? funcaoTag(tipo) : '<span class="t-caption text-secondary">Sem função</span>';
}

function cardProjeto(p) {
  const total = p.tarefas_total || 0;
  const feitas = p.tarefas_concluidas || 0;
  const pct = total ? Math.round(feitas / total * 100) : 0;
  const status = p.status !== 'ativo' ? `<span class="badge">${STATUS_PROJETO[p.status]}</span>` : '';
  const prazo = p.prazo ? ` · prazo ${dataBR(p.prazo)}` : '';
  return `
    <a class="card" href="#/projetos/${encodeURIComponent(p.id)}/quadro">
      <div class="row" style="justify-content:space-between; margin-bottom:8px; gap:8px;">${funcaoTagOuNada(p.chapeu_tipo)}<span class="row" style="gap:6px;">${status}<span class="text-secondary t-caption">${pct}%</span></span></div>
      <div class="card-title" style="font-size:var(--typography-size-base);">${escapeHtml(p.titulo)}</div>
      <div class="progress" style="margin-top:8px;"><span style="width:${pct}%"></span></div>
      <div class="t-caption text-secondary" style="margin-top:6px;">${feitas} de ${total} tarefas concluídas${prazo}</div>
    </a>`;
}

async function carregarProjetos() {
  const grid = document.getElementById('projetos-grid');
  try {
    const { projetos } = await VenturiAPI.api('/projetos');
    projetosCarregados = projetos;
    filtrarProjetos();
  } catch (e) {
    if (grid) grid.innerHTML = `<p class="form-erro">${escapeHtml(e.message)}</p>`;
  }
}

// Busca, status e função: filtra o que já foi carregado (sem ir de novo à API)
function filtrarProjetos() {
  const grid = document.getElementById('projetos-grid');
  if (!grid) return; // a pessoa já saiu da tela
  if (!projetosCarregados.length) {
    grid.innerHTML = `<div class="card" style="grid-column:1/-1; text-align:center;">
      <div class="card-title">Você ainda não tem projetos</div>
      <p class="text-secondary" style="margin-bottom:var(--spacing-3);">Crie o primeiro para começar a organizar suas tarefas.</p>
      <div><button class="btn btn-primary" onclick="Venturi.abrirFormProjeto()">+ Novo projeto</button></div>
    </div>`;
    return;
  }
  const busca = document.getElementById('proj-busca').value.trim().toLowerCase();
  const status = document.getElementById('proj-status').value;
  const funcao = document.getElementById('proj-funcao').value;
  const lista = projetosCarregados.filter((p) =>
    (status ? p.status === status : p.status !== 'arquivado')
    && (!funcao || p.chapeu_tipo === funcao)
    && (!busca || p.titulo.toLowerCase().includes(busca)));
  grid.innerHTML = lista.length ? lista.map(cardProjeto).join('')
    : '<p class="text-secondary">Nenhum projeto encontrado com esses filtros.</p>';
}

async function carregarChapeus() {
  chapeusDoUsuario = (await VenturiAPI.api('/chapeus')).chapeus;
  return chapeusDoUsuario;
}

// Pop-up de criar (sem projeto) ou editar (com projeto)
function formProjetoBody(p) {
  const v = (x) => escapeHtml(x || '');
  const opcoesFuncao = '<option value="">Sem função</option>' + chapeusDoUsuario.map((c) =>
    `<option value="${c.id}" ${p && p.chapeu_id === c.id ? 'selected' : ''}>${FUNCOES[c.tipo] ? FUNCOES[c.tipo].label : v(c.tipo)}</option>`).join('');
  const opcoesStatus = Object.entries(STATUS_PROJETO).map(([s, label]) =>
    `<option value="${s}" ${p && p.status === s ? 'selected' : ''}>${label}</option>`).join('');
  return `
    <label class="field"><span class="field-label">Nome do projeto</span><input class="input" id="pf-titulo" maxlength="120" placeholder="Ex: Identidade visual para..." value="${v(p && p.titulo)}"></label>
    <label class="field"><span class="field-label">Função</span><select class="input" id="pf-chapeu">${opcoesFuncao}</select></label>
    ${p ? `<label class="field"><span class="field-label">Status</span><select class="input" id="pf-status">${opcoesStatus}</select></label>` : ''}
    <label class="field"><span class="field-label">Prazo (opcional)</span><input class="input" type="date" id="pf-prazo" value="${v(p && p.prazo && String(p.prazo).slice(0, 10))}"></label>
    <label class="field"><span class="field-label">Descrição (opcional)</span><textarea class="input" rows="3" id="pf-descricao" placeholder="Detalhes do projeto...">${v(p && p.descricao)}</textarea></label>
  `;
}

async function abrirFormProjeto(projeto) {
  try {
    await carregarChapeus();
  } catch (e) {
    aviso(e.message);
    return;
  }
  openFormModal(
    projeto ? 'Editar projeto' : 'Novo projeto',
    formProjetoBody(projeto),
    projeto ? 'Salvar' : 'Criar projeto',
    'folder',
    projeto ? '' : 'Organize um novo projeto e defina quem cuida dele daqui pra frente.',
    () => salvarProjeto(projeto),
  );
  document.getElementById('pf-titulo').focus();
}

// Chamado pelo botão do pop-up. Se lançar erro, o pop-up mostra a mensagem e fica aberto.
async function salvarProjeto(projeto) {
  const titulo = document.getElementById('pf-titulo').value.trim();
  if (!titulo) throw new Error('Informe o nome do projeto.');
  const chapeu = document.getElementById('pf-chapeu').value;
  const corpo = {
    titulo,
    chapeu_id: chapeu ? Number(chapeu) : null,
    prazo: document.getElementById('pf-prazo').value || null,
    descricao: document.getElementById('pf-descricao').value.trim() || null,
  };
  if (projeto) {
    corpo.status = document.getElementById('pf-status').value;
    await VenturiAPI.api('/projetos/' + encodeURIComponent(projeto.id), { metodo: 'PATCH', corpo });
    aviso('Projeto salvo');
    carregarQuadro(projeto.id);
  } else {
    await VenturiAPI.api('/projetos', { metodo: 'POST', corpo });
    aviso('Projeto criado');
    carregarProjetos();
  }
}

// Quadro de um projeto real: cabeçalho + tarefas (só mostra; criar/mover tarefas fica com a P1)
async function carregarQuadro(id) {
  try {
    const caminho = '/projetos/' + encodeURIComponent(id);
    const [{ projeto }, { tarefas }] = await Promise.all([
      VenturiAPI.api(caminho), VenturiAPI.api(caminho + '/tarefas'), carregarChapeus(),
    ]);
    const titulo = document.getElementById('quadro-titulo');
    if (!titulo) return; // a pessoa já saiu da tela
    projetoAtual = projeto;
    const chapeu = chapeusDoUsuario.find((c) => c.id === projeto.chapeu_id);
    titulo.textContent = projeto.titulo;
    document.title = projeto.titulo + ' | Venturi';
    document.getElementById('quadro-funcao').innerHTML = chapeu ? funcaoTag(chapeu.tipo) : '';
    const partes = [`${tarefas.length} ${tarefas.length === 1 ? 'tarefa' : 'tarefas'}`, STATUS_PROJETO[projeto.status]];
    if (projeto.prazo) partes.push('prazo ' + dataBR(projeto.prazo));
    document.getElementById('quadro-sub').textContent = partes.join(' · ');
    document.getElementById('quadro-acoes').hidden = false;
    COLUNAS_TAREFA.forEach(([status]) => {
      const col = document.getElementById('quadro-col-' + status);
      const doStatus = tarefas.filter((t) => t.status === status);
      document.getElementById('quadro-conta-' + status).textContent = doStatus.length;
      col.innerHTML = doStatus.map((t) => `
        <div class="kanban-card" style="border-left:4px solid ${col.dataset.cor};">
          ${t.prioridade === 'alta' || t.prioridade === 'urgente' ? `<div><span class="badge badge-error">${t.prioridade}</span></div>` : ''}
          <div>${escapeHtml(t.titulo)}</div>
          ${t.prazo ? `<div class="t-caption text-secondary">${ic('calendar', {size:14})} ${dataBR(t.prazo)}</div>` : ''}
        </div>`).join('') || '<div class="kanban-add">Nenhuma tarefa</div>';
    });
    if (window.lucide) lucide.createIcons();
  } catch (e) {
    const titulo = document.getElementById('quadro-titulo');
    if (titulo) titulo.textContent = e.message;
  }
}

function editarProjetoAtual() {
  if (projetoAtual) abrirFormProjeto(projetoAtual);
}

function excluirProjetoAtual() {
  if (!projetoAtual) return;
  const p = projetoAtual;
  openFormModal('Excluir projeto?',
    `<p class="text-secondary">O projeto <b>${escapeHtml(p.titulo)}</b> e todas as tarefas dele serão apagados. Não dá para desfazer.</p>`,
    'Excluir projeto', 'trash-2', '',
    async () => {
      await VenturiAPI.api('/projetos/' + encodeURIComponent(p.id), { metodo: 'DELETE' });
      projetoAtual = null;
      location.hash = '#/projetos';
      aviso('Projeto excluído');
    });
}

// ---------------- FAQ accordion (Landing page) ----------------
function toggleFaq(el) {
  const ans = el.querySelector('.faq-answer');
  const icon = el.querySelector('.faq-icon');
  const isOpen = ans.style.display !== 'none';
  ans.style.display = isOpen ? 'none' : 'block';
  icon.classList.toggle('faq-icon-open', !isOpen);
}

// ---------------- Dark mode ----------------
function toggleDark() {
  document.body.classList.toggle('dark');
  try { localStorage.setItem('venturi-dark', document.body.classList.contains('dark') ? '1' : '0'); } catch (e) {}
}

// ---------------- Simple in-page tabs (e.g. Relatórios: Por Função / Por Tempo) ----------------
function showTab(tabEl, key) {
  const wrap = tabEl.closest('.content') || document;
  wrap.querySelectorAll('.tab').forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
  tabEl.classList.add('active');
  tabEl.setAttribute('aria-selected', 'true');
  wrap.querySelectorAll('[data-tab-panel]').forEach(p => p.style.display = 'none');
  const target = wrap.querySelector('[data-tab-panel="' + key + '"]');
  if (target) target.style.display = '';
}

// ---------------- Prototype navigation menu (not part of the product) ----------------
function buildProtoMenu() {
  const bySection = {};
  PAGES.forEach(p => {
    if (!bySection[p.section]) bySection[p.section] = [];
    bySection[p.section].push(p);
  });
  const fab = document.createElement('button');
  fab.className = 'proto-fab';
  fab.innerHTML = ic('map', {size:16}) + ' Mapa de telas';
  document.body.appendChild(fab);

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.style.display = 'none';
  overlay.innerHTML = `<div class="modal" style="max-width:640px; max-height:80vh; overflow-y:auto;">
    <div class="t-h3" style="margin-bottom:4px;">Mapa de telas do protótipo</div>
    <p class="text-secondary t-caption" style="margin-bottom:16px;">${PAGES.length} telas do protótipo, navegáveis livremente.</p>
    ${Object.keys(bySection).map(sec => `
      <div style="margin-bottom:16px;">
        <div class="t-label text-secondary" style="margin-bottom:6px;">${sec}</div>
        <div class="grid-auto" style="grid-template-columns:repeat(2,1fr); gap:8px;">
          ${bySection[sec].map(p => `<a class="chip" style="justify-content:flex-start;" href="#${sampleRoute(p.path)}">${p.title}</a>`).join('')}
        </div>
      </div>`).join('')}
    <button class="btn btn-secondary btn-block" id="proto-menu-close">Fechar</button>
  </div>`;
  document.body.appendChild(overlay);

  fab.addEventListener('click', () => overlay.style.display = 'flex');
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.style.display = 'none'; });
  document.getElementById('proto-menu-close').addEventListener('click', () => overlay.style.display = 'none');
  overlay.querySelectorAll('a').forEach(a => a.addEventListener('click', () => overlay.style.display = 'none'));
}

// ---------------- Init ----------------
function init() {
  els.navbar = document.getElementById('navbar');
  els.navbarModules = document.getElementById('navbar-modules');
  els.navbarRight = document.getElementById('navbar-right');
  els.hamburger = document.getElementById('btn-hamburger');
  els.sidebar = document.getElementById('sidebar');
  els.sidebarScrim = document.getElementById('sidebar-scrim');
  els.tabbar = document.getElementById('tabbar');
  els.content = document.getElementById('content');
  els.aiOverlay = document.getElementById('ai-overlay');
  els.aiDrawer = document.getElementById('ai-drawer');

  document.getElementById('ai-close').addEventListener('click', closeAI);
  els.aiOverlay.addEventListener('click', closeAI);
  document.getElementById('btn-hamburger').addEventListener('click', openSidebarMobile);
  els.sidebarScrim.addEventListener('click', closeSidebarMobile);

  // close the account dropdown when clicking anywhere outside it
  document.addEventListener('click', (e) => {
    const menu = document.getElementById('account-menu');
    if (menu && !e.target.closest('#navbar-account')) {
      menu.classList.remove('open');
      const btn = document.getElementById('avatar-btn');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
    if (!e.target.closest('.attach-wrap')) closeAttachMenu();
  });
  // close it on Escape too, and return focus to the trigger
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const menu = document.getElementById('account-menu');
    if (menu && menu.classList.contains('open')) {
      menu.classList.remove('open');
      const btn = document.getElementById('avatar-btn');
      if (btn) { btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
    }
    closeAttachMenu();
    closeDeleteModal();
    closeFormModal();
  });

  try { if (localStorage.getItem('venturi-dark') === '1') document.body.classList.add('dark'); } catch (e) {}

  window.Venturi = {
    openAI, closeAI, toggleDark, showTab, toggleFaq, setProjView, selectChip, filterFeed,
    openConversation, confirmDeleteAccount, closeDeleteModal, openFormModal, closeFormModal, submitFormModal,
    toggleAttachMenu, openPollModal, respondPoll, openFileAttach, handleFileAttach, openShareContactModal,
    addCustoFixo, editCustoFixo, deleteCustoFixo, addCustoVariavel, editCustoVariavel, deleteCustoVariavel,
    calcularHora, calcularServico, calcularProduto, enviarResposta,
    toggleReplyBox, enviarRespostaComentario, toggleLikeComment, editComment, deleteComment,
    scrollToConfigSection, aviso, perguntarIA, enviarMensagem, entrar, criarConta, sair, gerarTextoProposta,
    toggleEditPlanilha, cancelarPlanilha, salvarPlanilha, recalcFluxo, recalcDre, recalcMetas, recalcMarketing,
    toggleNovaPlanilhaCustom, criarPlanilhaCustom, excluirPlanilhaCustom,
    carregarConfiguracoes, salvarPerfil, trocarSenha, excluirConta,
    abrirModalPlano, fecharModalPlano, assinarPro, voltarParaFree, assinarProLanding,
    carregarProjetos, filtrarProjetos, abrirFormProjeto, carregarQuadro, editarProjetoAtual, excluirProjetoAtual,
  };

  // Enter envia na Venturi IA e nas mensagens diretas
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    if (e.target.id === 'ai-input') { e.preventDefault(); perguntarIA(); }
    else if (e.target.id === 'dm-input') { e.preventDefault(); enviarMensagem(); }
  });

  buildProtoMenu();
  window.addEventListener('hashchange', render);
  render();
  // Confere a sessão com a API ao abrir o app: se ela expirou, a API manda para o Login.
  if (VenturiAPI.logado()) VenturiAPI.usuarioAtual().then(atualizarAvatar);
  if (window.parent === window) setTimeout(showPlatformNotification, 2500);
}

init();

