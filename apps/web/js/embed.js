// ============================================================
// Venturi — integração com a apresentação (apresentacao/index.html)
// ============================================================
// Só age quando o app está dentro de um iframe: avisa a página de fora em que
// tela está (para trocar entre Web/Desktop/App sem perder o lugar) e obedece
// quando ela pede para mudar de tela ou de modo escuro. Aberto sozinho, não faz nada.
(function () {
  if (window.parent === window) return;
  document.documentElement.classList.add('embedded');
  function send() {
    try { parent.postMessage({ venturi: 'route', hash: location.hash || '#/', title: document.title, dark: document.body.classList.contains('dark') }, '*'); } catch (e) {}
  }
  window.addEventListener('hashchange', send);
  window.addEventListener('message', function (e) {
    var d = e.data || {};
    if (d.venturi === 'go' && d.hash && d.hash !== (location.hash || '#/')) location.hash = d.hash;
    if (d.venturi === 'dark' && document.body.classList.contains('dark') !== !!d.on) document.body.classList.toggle('dark', !!d.on);
    if (d.venturi === 'ping') send();
    if (d.venturi === 'shown' && !window.__venturiNotified && typeof showPlatformNotification === 'function') {
      window.__venturiNotified = true;
      setTimeout(showPlatformNotification, 1500);
    }
  });
  new MutationObserver(send).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  send();
})();

