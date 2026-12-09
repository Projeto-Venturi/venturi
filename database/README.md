# Banco de dados do Venturi

MySQL 8, InnoDB, utf8mb4.

## Migrações

Rode os arquivos de `migrations/` **na ordem do número**, cada um **uma vez só**:

| Ordem | Arquivo | O que faz |
|---|---|---|
| 1 | `venturi_schema.sql` | Cria as 21 tabelas base e as categorias do fórum |
| 2 | `002_precificacao.sql` | Funil de propostas (datas, validade, motivo da recusa), índices por mês e a tabela `config_precificacao` |

Total depois de todas: **22 tabelas**.

Quando alguém mudar o banco, cria um arquivo novo com o próximo número (`003_...sql`) em vez de editar os antigos.
Assim quem já tem o banco só roda o arquivo novo. Avise a equipe quando subir uma migração.

## Rodar no seu computador

1. Ligue o MySQL. No Windows: PowerShell **como administrador**, `Start-Service MySQL80`.
2. No MySQL Workbench, abra e execute `venturi_schema.sql`. Ele já cria o banco `venturi`.
3. Clique duas vezes no schema `venturi` (para ficar selecionado), abra e execute `002_precificacao.sql`.
4. Confira: `SHOW TABLES;` tem que listar 22 tabelas, incluindo `config_precificacao`.

## Rodar no MySQL da escola (o que a API do Render usa)

O banco lá se chama `cl205220`, não `venturi`. Por isso as migrações a partir da 002 não têm `USE`:

1. Conecte no `143.106.241.4` com o usuário `cl205220`.
2. Selecione o schema `cl205220`.
3. Execute só as migrações que ainda não foram rodadas lá.

## Saber se a 002 já foi rodada

```sql
SHOW TABLES LIKE 'config_precificacao';   -- se aparecer, a 002 já foi rodada
```

## Documentação

- `er-docs/precificacao.md`: dicionário de dados e regras das tabelas de precificação.
- O diagrama ER completo fica no arquivo do MySQL Workbench (`.mwb`) da equipe.
