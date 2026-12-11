# Dicionário de dados: Precificação

Tabelas do módulo de Precificação depois da migração `002_precificacao.sql`.
Todas são do usuário dono (`usuario_id`). A API sempre filtra por ele.

## Relacionamentos

```
usuarios 1 ── N custos_fixos
usuarios 1 ── N custos_variaveis N ── 0..1 projetos
usuarios 1 ── N propostas 1 ── N itens_proposta
usuarios 1 ── 0..1 config_precificacao
```

Se o usuário for apagado, tudo dele é apagado junto (`ON DELETE CASCADE`).
Se um projeto for apagado, o custo variável continua, só perde o vínculo (`ON DELETE SET NULL`).

## custos_fixos

Gastos que se repetem (ou que diluímos no mês), como software, contador e internet.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| id | INT AUTO_INCREMENT | não | | Chave primária |
| usuario_id | CHAR(36) | não | | Dono (FK usuarios) |
| descricao | VARCHAR(120) | não | | Ex.: "Assinatura de software" |
| valor | DECIMAL(10,2) | não | | Valor em R$ na periodicidade informada |
| periodicidade | ENUM('mensal','anual','unico') | não | | Como o valor se repete |
| categoria | VARCHAR(60) | sim | | Ex.: Ferramentas, Infra, Serviços |
| ativo | TINYINT(1) | não | 1 | 0 = excluído (soft delete) |

Regra: no custo fixo mensal entram só os ativos. Anual e único são divididos por 12.

## custos_variaveis

Gastos que mudam de trabalho para trabalho, como material ou banco de imagens.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| id | INT AUTO_INCREMENT | não | | Chave primária |
| usuario_id | CHAR(36) | não | | Dono (FK usuarios) |
| projeto_id | CHAR(36) | sim | | Projeto ao qual o gasto pertence (FK projetos) |
| descricao | VARCHAR(120) | não | | Ex.: "Banco de imagens" |
| valor | DECIMAL(10,2) | não | | Valor em R$ |
| data | DATE | não | | Dia do gasto |

Índice `(usuario_id, data)`: lista os custos do mês.

## config_precificacao (nova na 002)

Parâmetros da calculadora, 1 linha por usuário. Sem linha, a API usa os padrões.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| usuario_id | CHAR(36) | não | | Chave primária e FK usuarios |
| pro_labore | DECIMAL(10,2) | não | 0 | Quanto a pessoa quer receber por mês |
| horas_mes | SMALLINT | não | 120 | Horas produtivas (cobráveis) no mês |
| imposto_pct | DECIMAL(5,2) | não | 6.00 | % de imposto sobre o preço |
| margem_pct | DECIMAL(5,2) | não | 30.00 | Margem de lucro padrão (%) |
| updated_at | DATETIME | não | agora | Última alteração |

## propostas

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| id | CHAR(36) | não | | UUID gerado pela API |
| usuario_id | CHAR(36) | não | | Quem enviou (FK usuarios) |
| cliente_nome | VARCHAR(120) | não | | Nome do cliente |
| cliente_email | VARCHAR(150) | sim | | E-mail do cliente |
| titulo | VARCHAR(200) | não | | Ex.: "Identidade visual completa" |
| texto_intro | TEXT | sim | | Texto de apresentação |
| validade_dias | SMALLINT | não | 15 | **(002)** Dias de validade a partir do envio |
| valor_total | DECIMAL(12,2) | não | 0 | Soma dos itens, calculada pela API |
| status | ENUM | não | rascunho | rascunho, enviada, visualizada, aceita, recusada |
| token_publico | CHAR(32) | não | | Token do link público (32 hexadecimais, único) |
| enviada_em | DATETIME | sim | | **(002)** Quando saiu do rascunho |
| visualizada_em | DATETIME | sim | | Primeira vez que o cliente abriu o link |
| aceita_em | DATETIME | sim | | Quando foi aceita |
| recusada_em | DATETIME | sim | | **(002)** Quando foi recusada |
| motivo_recusa | VARCHAR(500) | sim | | **(002)** Motivo opcional escrito pelo cliente |
| created_at | DATETIME | não | agora | Criação |
| updated_at | DATETIME | não | agora | **(002)** Última alteração |

Índices: `token_publico` (único), `(usuario_id, status)` para as colunas do funil e `(usuario_id, created_at)` **(002)** para filtrar por mês.

### Status e transições

| De | Para | Quem dispara | Coluna gravada |
|---|---|---|---|
| (nova) | rascunho | usuária | created_at |
| rascunho | enviada | usuária | enviada_em |
| enviada | visualizada | cliente abre o link | visualizada_em |
| enviada / visualizada | aceita | cliente ou usuária | aceita_em |
| enviada / visualizada | recusada | cliente ou usuária | recusada_em, motivo_recusa |
| enviada / visualizada | rascunho | usuária (voltar para edição) | |
| aceita / recusada | | estado final, não edita mais | |

Validade: a proposta vence em `enviada_em + validade_dias`.

## itens_proposta

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| id | INT AUTO_INCREMENT | não | | Chave primária |
| proposta_id | CHAR(36) | não | | FK propostas |
| descricao | VARCHAR(255) | não | | Ex.: "Logotipo + variações" |
| quantidade | DECIMAL(8,2) | não | 1 | Quantidade |
| valor_unitario | DECIMAL(10,2) | não | | Preço unitário em R$ |
| valor_total | DECIMAL(12,2) | não | | quantidade × valor_unitario (API) |
| ordem | INT | não | 0 | Posição na proposta |
