// ============================================================
// Venturi — cliente da API para o front em JS puro
// Copie este arquivo para o front e inclua com <script src="venturi-api.js"></script>
// antes do app.js. Ele guarda os tokens e renova a sessão sozinho.
// ============================================================
const VenturiAPI = (function () {
  const BASE = window.VENTURI_API_URL || 'http://localhost:3000';
  const PLATAFORMA = (typeof PLATFORM !== 'undefined' && PLATFORM === 'app') ? 'mobile' : (typeof PLATFORM !== 'undefined' ? PLATFORM : 'web');
  const K_ACCESS = 'venturi-access', K_REFRESH = 'venturi-refresh';

  function salvar({ accessToken, refreshToken }) {
    localStorage.setItem(K_ACCESS, accessToken);
    localStorage.setItem(K_REFRESH, refreshToken);
  }
  function limpar() {
    localStorage.removeItem(K_ACCESS);
    localStorage.removeItem(K_REFRESH);
  }

  async function bruto(caminho, { metodo = 'GET', corpo, token } = {}) {
    const headers = {};
    if (corpo !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    const resp = await fetch(BASE + caminho, {
      method: metodo, headers, body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });
    const dados = resp.status === 204 ? null : await resp.json().catch(() => null);
    return { ok: resp.ok, status: resp.status, dados };
  }

  // Erro com a mensagem da API, pronta para mostrar na tela (ex.: Venturi.aviso(err.message))
  function falhou(r) {
    const e = new Error((r.dados && r.dados.erro) || 'Não foi possível falar com o servidor.');
    e.status = r.status;
    return e;
  }

  let renovando = null; // evita várias renovações ao mesmo tempo
  async function renovar() {
    const refreshToken = localStorage.getItem(K_REFRESH);
    if (!refreshToken) return false;
    renovando = renovando || bruto('/auth/refresh', { metodo: 'POST', corpo: { refreshToken } })
      .finally(() => { renovando = null; });
    const r = await renovando;
    if (r.ok) { salvar(r.dados); return true; }
    limpar();
    return false;
  }

  // Chamada autenticada: api('/projetos'), api('/projetos', { metodo: 'POST', corpo: {...} })
  async function api(caminho, opcoes = {}) {
    let r = await bruto(caminho, { ...opcoes, token: localStorage.getItem(K_ACCESS) });
    if (r.status === 401 && r.dados && r.dados.codigo === 'token_expirado' && await renovar()) {
      r = await bruto(caminho, { ...opcoes, token: localStorage.getItem(K_ACCESS) });
    }
    if (r.status === 401) { limpar(); location.hash = '#/login'; }
    if (!r.ok) throw falhou(r);
    return r.dados;
  }

  async function cadastrar({ nome, email, senha, nicho }) {
    const r = await bruto('/auth/cadastro', { metodo: 'POST', corpo: { nome, email, senha, nicho, plataforma: PLATAFORMA } });
    if (!r.ok) throw falhou(r);
    salvar(r.dados);
    return r.dados.usuario;
  }

  async function entrar(email, senha) {
    const r = await bruto('/auth/login', { metodo: 'POST', corpo: { email, senha, plataforma: PLATAFORMA } });
    if (!r.ok) throw falhou(r);
    salvar(r.dados);
    return r.dados.usuario;
  }

  async function sair() {
    const refreshToken = localStorage.getItem(K_REFRESH);
    limpar();
    if (refreshToken) await bruto('/auth/logout', { metodo: 'POST', corpo: { refreshToken } }).catch(() => {});
    location.hash = '#/login';
  }

  async function usuarioAtual() {
    if (!localStorage.getItem(K_REFRESH)) return null;
    try { return (await api('/auth/me')).usuario; } catch (e) { return null; }
  }

  return { api, cadastrar, entrar, sair, usuarioAtual, logado: () => !!localStorage.getItem(K_REFRESH) };
})();
