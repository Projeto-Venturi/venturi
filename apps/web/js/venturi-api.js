// ============================================================
// Venturi — cliente da API para o front em JS puro
// Incluído no index.html depois do platform.js e antes do app.js.
// Guarda os tokens e renova a sessão sozinho.
//
// Por padrão usa a API publicada no Render. Para usar a API rodando no seu
// computador (npm run dev:api), abra o console do navegador e rode:
//   localStorage.setItem('venturi-api-url', 'http://localhost:3000')
// e recarregue a página. Para voltar: localStorage.removeItem('venturi-api-url')
// ============================================================
const VenturiAPI = (function () {
  const BASE = window.VENTURI_API_URL || localStorage.getItem('venturi-api-url') || 'https://venturi-api.onrender.com';
  const PLATAFORMA = (typeof PLATFORM !== 'undefined' && PLATFORM === 'app') ? 'mobile' : (typeof PLATFORM !== 'undefined' ? PLATFORM : 'web');
  const K_ACCESS = 'venturi-access', K_REFRESH = 'venturi-refresh', K_USUARIO = 'venturi-usuario';

  function salvar({ accessToken, refreshToken }) {
    localStorage.setItem(K_ACCESS, accessToken);
    localStorage.setItem(K_REFRESH, refreshToken);
  }
  function limpar() {
    localStorage.removeItem(K_ACCESS);
    localStorage.removeItem(K_REFRESH);
    localStorage.removeItem(K_USUARIO);
  }
  function guardarUsuario(u) {
    if (u) localStorage.setItem(K_USUARIO, JSON.stringify(u));
    return u;
  }

  async function bruto(caminho, { metodo = 'GET', corpo, token } = {}) {
    const headers = {};
    if (corpo !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    let resp;
    try {
      resp = await fetch(BASE + caminho, {
        method: metodo, headers, body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
      });
    } catch (e) {
      // Sem internet, ou a API fora do ar: status 0
      return { ok: false, status: 0, dados: { erro: 'Não foi possível conectar ao servidor. Verifique sua internet e tente de novo.' } };
    }
    const dados = resp.status === 204 ? null : await resp.json().catch(() => null);
    return { ok: resp.ok, status: resp.status, dados };
  }

  // Erro com a mensagem da API, pronta para mostrar na tela (ex.: Venturi.aviso(err.message))
  function falhou(r) {
    const e = new Error((r.dados && r.dados.erro) || 'Não foi possível falar com o servidor.');
    e.status = r.status;
    e.codigo = r.dados && r.dados.codigo; // ex.: "limite_plano" quando o plano Free não deixa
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
    // Só desloga se o servidor recusou a sessão; sem internet, mantém para tentar depois
    if (r.status === 401) limpar();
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
    return guardarUsuario(r.dados.usuario);
  }

  async function entrar(email, senha) {
    const r = await bruto('/auth/login', { metodo: 'POST', corpo: { email, senha, plataforma: PLATAFORMA } });
    if (!r.ok) throw falhou(r);
    salvar(r.dados);
    return guardarUsuario(r.dados.usuario);
  }

  async function sair() {
    const refreshToken = localStorage.getItem(K_REFRESH);
    limpar();
    if (refreshToken) await bruto('/auth/logout', { metodo: 'POST', corpo: { refreshToken } });
    location.hash = '#/login';
  }

  async function usuarioAtual() {
    if (!localStorage.getItem(K_REFRESH)) return null;
    try { return guardarUsuario((await api('/auth/me')).usuario); } catch (e) { return null; }
  }

  // Último usuário que a API devolveu (sem ir ao servidor), para mostrar nome e iniciais na hora
  function usuarioSalvo() {
    try { return JSON.parse(localStorage.getItem(K_USUARIO)); } catch (e) { return null; }
  }

  // Chamada SEM login, para as páginas públicas (ex.: o cliente abrindo o link da proposta):
  // publico('/publico/propostas/' + token), publico(caminho, { metodo: 'POST', corpo: {...} })
  async function publico(caminho, opcoes = {}) {
    const r = await bruto(caminho, opcoes);
    if (!r.ok) throw falhou(r);
    return r.dados;
  }

  // ----- Conta (tela de Configurações) -----

  // atualizarPerfil({ nome, nicho, avatar_url }) — manda só o que mudou
  async function atualizarPerfil(campos) {
    return guardarUsuario((await api('/auth/me', { metodo: 'PATCH', corpo: campos })).usuario);
  }

  // Troca a senha. A API encerra a sessão nos outros aparelhos e devolve tokens novos para este.
  async function trocarSenha(senhaAtual, novaSenha) {
    salvar(await api('/auth/me/senha', { metodo: 'PATCH', corpo: { senhaAtual, novaSenha, plataforma: PLATAFORMA } }));
  }

  // Exclui a conta de vez (pede a senha) e limpa a sessão
  async function excluirConta(senha) {
    await api('/auth/me', { metodo: 'DELETE', corpo: { senha } });
    limpar();
  }

  // { plano, limites, uso } — limites null = ilimitado
  async function plano() {
    return api('/auth/me/plano');
  }

  // Pagamento simulado: só troca o plano ('pro' ou 'free'). Devolve { plano, limites, uso }.
  async function mudarPlano(novo) {
    const r = await api('/auth/me/plano', { metodo: 'PATCH', corpo: { plano: novo } });
    const u = usuarioSalvo();
    if (u) guardarUsuario({ ...u, plano: r.plano });
    return r;
  }

  return {
    api, publico, cadastrar, entrar, sair, usuarioAtual, usuarioSalvo, logado: () => !!localStorage.getItem(K_REFRESH),
    atualizarPerfil, trocarSenha, excluirConta, plano, mudarPlano,
  };
})();
