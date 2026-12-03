# Colocar a API no ar (Render)

A API roda no plano gratuito do [Render](https://render.com) e usa o MySQL da escola.

> **Plano gratuito:** depois de 15 min sem nenhuma requisição, o Render desliga a API. A próxima requisição leva até 1 min para ligar de novo.
> No dia da banca, abra o app alguns minutos antes da apresentação.

## 1. Criar a conta

1. Entre em <https://render.com> e clique em **Get Started**, depois em **GitHub**.
2. Autorize o Render a ver a organização **Projeto-Venturi** (pode ser só o repositório `venturi`).
   Se a organização não aparecer na lista, alguém com permissão de dono da organização precisa aprovar o acesso no GitHub.

## 2. Criar o serviço

**New +**, depois **Web Service**, depois escolha o repositório `Projeto-Venturi/venturi`, e preencha:

| Campo | Valor |
|---|---|
| Name | `venturi-api` (vira o endereço `https://venturi-api.onrender.com`, ou com um sufixo se o nome já existir) |
| Language | `Node` |
| Branch | `main` (enquanto o PR não for aceito, use `feat/auth` para testar) |
| Region | `Virginia (US East)`, a mais perto do Brasil |
| Root Directory | *(deixe vazio: a raiz do repositório)* |
| Build Command | `npm ci --workspace=apps/api --include-workspace-root=false` |
| Start Command | `npm run start:api` |
| Instance Type | `Free` |

Root Directory fica vazio porque o `package-lock.json` está na raiz do monorepo.

## 3. Variáveis de ambiente

Em **Environment Variables** (ou depois, na aba **Environment**), adicione:

| Chave | Valor |
|---|---|
| `NODE_VERSION` | `24` |
| `DB_HOST` | `143.106.241.4` |
| `DB_PORT` | `3306` |
| `DB_USER` | `cl205220` |
| `DB_PASSWORD` | *a senha do banco: cole só aqui, nunca no código nem no chat* |
| `DB_NAME` | `cl205220` |
| `JWT_SECRET` | *um segredo NOVO, diferente do `.env` local (veja abaixo)* |
| `CORS_ORIGIN` | *deixe vazio por enquanto; quando o front tiver endereço, coloque aqui* |

Não crie a variável `PORT`: o Render define a porta sozinho.

Para gerar o `JWT_SECRET`, rode no terminal:

```
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Use um segredo diferente do local. Assim um token gerado no seu computador não vale na API publicada.

## 4. Settings

- **Health Check Path:** `/`
- **Auto-Deploy:** `On Commit`. Cada merge na branch escolhida publica a API de novo.

Clique em **Create Web Service** e acompanhe a aba **Logs** até aparecer `Servidor rodando em ...`.

## 5. Testar

Troque o endereço pelo do seu serviço:

1. `https://venturi-api.onrender.com/` deve responder `{"mensagem":"API do Venturi no ar!"}`.
   Isso mostra que a API subiu.
2. `https://venturi-api.onrender.com/categorias` deve listar as 5 categorias do fórum.
   Isso mostra que **a API consegue acessar o banco da escola**. Esse é o teste que importa.

Se o passo 2 der erro, confira na aba **Logs**:

| Erro no log | O que significa |
|---|---|
| `ETIMEDOUT` / `connect ETIMEDOUT 143.106.241.4:3306` | O firewall da escola bloqueia conexões de fora do Brasil ou de servidores na nuvem. Fale com o professor ou a TI, ou usamos um banco na nuvem. |
| `ER_ACCESS_DENIED_ERROR` | Usuário ou senha errados, ou o usuário `cl205220` só pode entrar a partir de certos IPs. |
| `ECONNREFUSED` | O MySQL da escola está desligado ou mudou de porta. |

## 6. Depois

- No front, defina `window.VENTURI_API_URL = 'https://venturi-api.onrender.com'` antes de carregar `venturi-api.js`.
- Quando o front estiver publicado, coloque o endereço dele em `CORS_ORIGIN`, por exemplo `https://venturi.exemplo.com,null`. O `null` é para o Electron, que abre arquivos locais.
