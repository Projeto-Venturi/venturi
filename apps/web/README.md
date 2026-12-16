# Venturi — Web

Front em HTML, CSS e JavaScript puro (sem build). O mesmo código serve a Web, o Desktop (Electron) e o App.
A plataforma vem de `?p=web|desktop|app` na URL, e o CSS esconde o que não vale em cada uma (veja `js/platform.js`).

## Rodar

O front precisa ser aberto por um servidor local, não com dois cliques no arquivo. Qualquer um destes serve:

- VS Code: extensão **Live Server**, botão direito no `index.html` e depois **Open with Live Server**.
- Terminal, na raiz do repositório: `npx serve apps/web`

Por padrão ele usa a API publicada (`https://venturi-api.onrender.com`). A primeira requisição pode levar até 1 min se a API estiver "dormindo".
Para usar a API rodando no seu computador, veja o comentário no topo de `js/venturi-api.js`.

## Arquivos

| Arquivo | O que tem |
|---|---|
| `index.html` | Estrutura fixa: navbar, sidebar, tab bar, gaveta da IA. Carrega os CSS e JS abaixo |
| `css/tokens.css` | Cores, fontes e espaçamentos (design tokens) |
| `css/base.css`, `css/layout.css`, `css/components.css` | Estilos gerais, estrutura das telas e componentes (botões, cards, campos...) |
| `css/print.css` | Só na impressão: deixa a proposta pronta para "Salvar como PDF" (sem menus nem botões, A4) |
| `js/vendor/lucide.js` | Ícones [Lucide](https://lucide.dev) |
| `js/platform.js` | Descobre a plataforma (web, desktop ou app) |
| `js/venturi-api.js` | Fala com a API: login, cadastro, tokens e renovação da sessão. `publico()` chama sem login |
| `js/pages.js` | Dados de exemplo e o HTML de cada tela (`PAGES`) |
| `js/precificacao.js` | Módulo de Precificação: custos, calculadora, propostas, funil e página pública, usando a API |
| `js/app.js` | Roteador (`#/rota`), navbar e sidebar, login/cadastro e ações das telas |
| `js/embed.js` | Conversa com a apresentação quando o app está dentro de uma moldura |
| `apresentacao/index.html` | Moldura que mostra o app como Web, Desktop e App lado a lado (para apresentar) |

## Login

- Telas com `access: 'Pública...'` em `pages.js` abrem sem login. Todas as outras mandam para `#/login` se não houver sessão.
- Login e cadastro já usam a API. Os módulos (projetos, propostas, comunidade...) ainda mostram dados de exemplo.
