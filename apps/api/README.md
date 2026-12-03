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

## Front (JS puro)

O arquivo [`apps/web/js/venturi-api.js`](../web/js/venturi-api.js) cuida dos tokens e da renovação. Ele já está incluído no `index.html` do front. Para usar:

```js
await VenturiAPI.cadastrar({ nome, email, senha, nicho });
await VenturiAPI.entrar(email, senha);
const projetos = await VenturiAPI.api('/projetos');
await VenturiAPI.sair();
```

Os erros viram `Error` com a mensagem da API: `catch (e) { Venturi.aviso(e.message) }`.
