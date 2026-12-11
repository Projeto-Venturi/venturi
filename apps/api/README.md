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

## Projetos e chapéus

As rotas de projetos, tarefas e subtarefas estão em [`src/routes/projetos.js`](src/routes/projetos.js), que é o modelo para as outras rotas. Cada rota tem um comentário com o formato.

- `GET /projetos` também devolve, em cada projeto, `chapeu_tipo` (`financeiro`, `marketing`...) e a contagem de tarefas `tarefas_total` / `tarefas_concluidas`. A tela de projetos usa isso para mostrar a função e o progresso.
- `GET /chapeus` devolve `{ chapeus: [{ id, tipo, cor_hex, nome_custom }] }`, os 4 chapéus/funções do usuário. Use o `id` no campo `chapeu_id` do projeto.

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

## Precificação

Precisa da migração `database/migrations/002_precificacao.sql`. Todas as rotas abaixo exigem login (Bearer), menos as de `/publico`.
As fórmulas estão em [`src/lib/precificacao.js`](src/lib/precificacao.js) e são testadas com `npm test` (dentro de `apps/api`).
Explicação das fórmulas, com o exemplo numérico: [`docs/precificacao-formulas.md`](docs/precificacao-formulas.md).
Valores em dinheiro vão e voltam como número (`150.5`), com no máximo 2 casas. Datas como `AAAA-MM-DD`, meses como `AAAA-MM`.

### Custos

| Método | Rota | Corpo / filtros | Resposta |
|---|---|---|---|
| GET | `/custos-fixos` | | `{ custos, total_mensal }` (cada custo tem `valor_mensal`) |
| POST | `/custos-fixos` | `descricao, valor, periodicidade (mensal/anual/unico), categoria?` | `201 { custo }` |
| PATCH | `/custos-fixos/:id` | qualquer campo do POST | `{ custo }` |
| DELETE | `/custos-fixos/:id` | | `204` (marca `ativo = 0`) |
| GET | `/custos-variaveis` | `?projeto_id= ?mes=AAAA-MM` | `{ custos, total }` (cada custo tem `projeto_titulo`) |
| POST | `/custos-variaveis` | `descricao, valor, data, projeto_id?` | `201 { custo }` |
| PATCH | `/custos-variaveis/:id` | qualquer campo do POST | `{ custo }` |
| DELETE | `/custos-variaveis/:id` | | `204` |

### Calculadora

| Método | Rota | Corpo | Resposta |
|---|---|---|---|
| GET | `/precificacao/config` | | `{ config: { pro_labore, horas_mes, imposto_pct, margem_pct } }` |
| PUT | `/precificacao/config` | qualquer campo da config | `{ config }` |
| GET | `/precificacao/resumo` | `?mes=AAAA-MM` (padrão: mês atual) | `{ mes, custo_fixo_mensal, custos_variaveis_mes, custo_hora, config }` |
| POST | `/precificacao/calcular` | `{ tipo: 'hora' }` ou `{ tipo: 'servico', horas, projeto_id?, custos_extras?, prazo_dias? }` ou `{ tipo: 'produto', material?, outros?, minutos? }`; todos aceitam `margem_pct?` | `{ tipo, custo_base, faixas: { minimo, ideal, premium }, detalhes }` |

### Propostas

| Método | Rota | Corpo / filtros | Resposta |
|---|---|---|---|
| GET | `/propostas` | `?status= ?mes= ?cliente=` | `{ propostas }` (sem itens) |
| GET | `/propostas/funil` | `?mes= ?cliente=` | `{ colunas: { rascunho: { quantidade, valor }, ... }, taxa_conversao }`. Só no Pro |
| POST | `/propostas` | `cliente_nome, cliente_email?, titulo, texto_intro?, validade_dias?, itens?: [{ descricao, quantidade?, valor_unitario }]` | `201 { proposta }`. Free: 5 por mês |
| GET | `/propostas/:id` | | `{ proposta }` com `itens`, `valida_ate`, `vencida` e `proximos_status` |
| PATCH | `/propostas/:id` | campos do POST (`itens` troca a lista toda) | `{ proposta }`. `409` se aceita/recusada |
| PATCH | `/propostas/:id/status` | `{ status }` | `{ proposta }`. `409` se a transição não é permitida |
| POST | `/propostas/:id/novo-link` | | `{ proposta }` com outro `token_publico` |
| DELETE | `/propostas/:id` | | `204`. Só rascunho |

Funil: `rascunho → enviada → visualizada → aceita | recusada`. Enviada ou visualizada pode voltar para rascunho.
"Visualizada" é marcada sozinha quando o cliente abre o link. Não dá para enviar proposta sem itens.

Datas: todas vêm como texto no fuso do banco (`"2026-12-26 14:14:38"`, por causa do `dateStrings` no `db.js`).
`valida_ate` (envio + validade) e `vencida` são calculadas pelo MySQL, e as datas gravadas usam `NOW()` do MySQL.

Plano Free (ver `lib/planos.js`): a 6ª proposta do mês e o `GET /propostas/funil` respondem `403 { erro, codigo: "limite_plano" }`.
A lista `GET /propostas` (o Kanban) funciona nos dois planos.

### Link público (sem login)

O link para o cliente é `<endereço do front>/#/proposta/<token_publico>`.

| Método | Rota | Corpo | Resposta |
|---|---|---|---|
| GET | `/publico/propostas/:token` | | `{ proposta }` só com o que o cliente pode ver |
| POST | `/publico/propostas/:token/aceitar` | | `{ proposta }`. `409` se já decidida ou vencida |
| POST | `/publico/propostas/:token/recusar` | `motivo?` | `{ proposta }` |

A `proposta` pública traz `marca_venturi`: `true` quando quem enviou está no Free (o PDF sai com "feito com Venturi").

Rascunho e token inválido dão `404`. Limite de 60 requisições a cada 15 min por IP.
