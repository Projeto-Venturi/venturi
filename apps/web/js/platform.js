// ============================================================
// Venturi — plataforma atual (web, desktop ou app)
// ============================================================
// A mesma interface roda nas três plataformas, mas cada uma oferece um
// conjunto diferente de funções (ver docs: "Funcionalidades por plataforma").
//   - desktop: o Electron expõe window.venturiDesktop (desktop/src/main/preload.js)
//   - qualquer uma: ?p=web|desktop|app na URL (usado pela apresentação)
//   - padrão: web
// O valor vai para <html data-platform="..."> e o CSS esconde o que não vale
// naquela plataforma usando as classes:
//   .only-web / .only-desktop / .only-app  → aparece só nessa plataforma
//   .hide-desktop / .hide-app              → some nessa plataforma
//   .not-web                               → aparece no desktop e no app
const PLATFORM = (function () {
  let p = null;
  try { p = new URLSearchParams(location.search).get('p'); } catch (e) {}
  // No arquivo único (apresentacao/Venturi.html) a plataforma já vem gravada em cada moldura
  if (!p && window.VENTURI_PLATFORM) p = window.VENTURI_PLATFORM;
  if (!p && window.venturiDesktop) p = 'desktop';
  if (['web', 'desktop', 'app'].indexOf(p) < 0) p = 'web';
  document.documentElement.dataset.platform = p;
  return p;
})();

// Telas que só existem na Web. No desktop e no app quem chega nelas vai para o Login.
const WEB_ONLY_PATHS = ['/', '/cadastro', '/onboarding', '/proposta/:token'];

// Selo "Disponível offline" (só aparece no desktop)
function offlineBadge() {
  return `<span class="badge badge-success only-desktop" style="display:inline-flex;align-items:center;gap:4px;">${ic('wifi-off', {size:12})} Disponível offline</span>`;
}

// Aviso curto sobre o que a plataforma faz naquela tela
function platformNote(cls, text) {
  return `<div class="card platform-note ${cls}">${ic('info', {size:16})}<span>${text}</span></div>`;
}

// Notificação de exemplo: nativa do Windows no desktop, push no app.
function showPlatformNotification() {
  if (PLATFORM === 'web' || document.getElementById('platform-toast')) return;
  const el = document.createElement('div');
  el.id = 'platform-toast';
  el.className = 'platform-toast platform-toast-' + PLATFORM;
  el.setAttribute('role', 'status');
  el.innerHTML = `
    <img src="img/logo.jpg" alt="">
    <div><b>${PLATFORM === 'desktop' ? 'Venturi' : 'VENTURI · agora'}</b>
    <div>Ana Ferreira visualizou sua proposta "Identidade visual completa".</div></div>
    <button type="button" aria-label="Fechar notificação">${ic('x', {size:14})}</button>`;
  document.body.appendChild(el);
  if (window.lucide) lucide.createIcons();
  el.querySelector('button').addEventListener('click', () => el.remove());
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 400); }, 6000);
}

