# venturi-api

API do Venturi: Node.js + Express 5 + MySQL (mysql2).

## Rodar

1. Crie o banco com `database/migrations/venturi_schema.sql` (na raiz deste repositório).
2. `npm install` (na raiz do repositório)
3. Copie `.env.example` para `.env` e preencha, gerando o `JWT_SECRET` com o comando que está lá.
4. `npm run dev:api` (na raiz) deixa a API em `http://localhost:3000`.

Para publicar a API no Render, veja [DEPLOY.md](DEPLOY.md).

## Autenticação

Funciona com dois tokens:

- **accessToken** dura 15 min e vai em toda requisição protegida, no header `Authorization: Bearer <accessToken>`.
- **refreshToken** dura 30 dias e serve só para pegar um par novo em `/auth/refresh`. No banco fica apenas o hash dele.

| Método | Rota | Corpo (JSON) | Resposta |
|---|---|---|---|
| POST | `/auth/cadastro` | `nome, email, senha, nicho?, plataforma?` | `201 { usuario, accessToken, refreshToken }` |
| POST | `/auth/login` | `email, senha, plataforma?` | `200 { usuario, accessToken, refreshToken }` |
| POST | `/auth/refresh` | `refreshToken` | `200 { accessToken, refreshToken }` (o antigo deixa de valer) |
| POST | `/auth/logout` | `refreshToken` | `204` |
| GET | `/auth/me` | (Bearer) | `200 { usuario }` |
| PATCH | `/auth/me` | `nome?, nicho?, avatar_url?` (Bearer) | `200 { usuario }` |
| PATCH | `/auth/me/senha` | `senhaAtual, novaSenha, plataforma?` (Bearer) | `200 { accessToken, refreshToken }` (encerra as sessões nos outros aparelhos) |
| DELETE | `/auth/me` | `senha` (Bearer) | `204` (apaga a conta e tudo dela, em cascata) |
| GET | `/auth/me/plano` | (Bearer) | `200 { plano, limites, uso }` (`null` nos limites = ilimitado) |
| PATCH | `/auth/me/plano` | `plano` (`free` ou `pro`) (Bearer) | `200 { plano, limites, uso }` (pagamento **simulado**: só troca o plano) |

`plataforma` aceita `web`, `mobile` ou `desktop` (padrão `web`).

Os erros sempre vêm como `{ "erro": "mensagem em português" }`, que já pode ir direto para a tela. Quando o access token vence, a resposta é `401` com `"codigo": "token_expirado"`. Aí o front chama `/auth/refresh` e repete a requisição.

O cadastro também cria os 4 chapéus/funções do usuário (financeiro, operacional, marketing, vendas).

Login e cadastro aceitam até 20 tentativas por IP a cada 15 min.

### Proteger uma rota nova

```js
import { autenticar } from '../middleware/autenticar.js';

router.get('/projetos', autenticar(jwtSecret), async (req, res) => {
  const [projetos] = await pool.query('SELECT * FROM projetos WHERE usuario_id = ?', [req.usuarioId]);
  res.json(projetos);
});
```

**Sempre** filtre por `req.usuarioId`, para um usuário nunca ver os dados de outro.

## Limites do plano Free

Os limites de cada plano ficam em [`src/lib/planos.js`](src/lib/planos.js) (Free: 3 projetos ativos, 5 propostas/mês, IA 20/dia; Pro: ilimitado, IA 60/dia).

Antes de criar algo que tem limite, chame `verificarLimite`. Se passou do limite, a API responde sozinha `403 { erro, codigo: "limite_plano" }`:

```js
import { verificarLimite } from '../lib/planos.js';

router.post('/propostas', auth, async (req, res) => {
  await verificarLimite(pool, req.usuarioId, 'proposta'); // ou 'projeto'
  // ... cria a proposta normalmente
});
```

Projetos já fazem isso (ao criar e ao reativar um projeto concluído/arquivado). Só contam os projetos `ativo` e `pausado`.

## Front (JS puro)

O arquivo [`apps/web/js/venturi-api.js`](../web/js/venturi-api.js) cuida dos tokens e da renovação. Ele já está incluído no `index.html` do front. Para usar:

```js
await VenturiAPI.cadastrar({ nome, email, senha, nicho });
await VenturiAPI.entrar(email, senha);
const projetos = await VenturiAPI.api('/projetos');
await VenturiAPI.sair();

// Configurações da conta
await VenturiAPI.atualizarPerfil({ nome, nicho, avatar_url });
await VenturiAPI.trocarSenha(senhaAtual, novaSenha);
await VenturiAPI.excluirConta(senha);
const { plano, limites, uso } = await VenturiAPI.plano();
await VenturiAPI.mudarPlano('pro'); // ou 'free' (pagamento simulado)
```

Uma página que precisa buscar dados ao abrir pode ter `aoAbrir: () => Venturi.minhaFuncao()` no `pages.js` (veja `/configuracoes`).

Os erros viram `Error` com a mensagem da API: `catch (e) { Venturi.aviso(e.message) }`.
