# Testes do módulo de Precificação

Resultado em 11/12/2026. Para rodar os testes automáticos, dentro de `apps/api`: `npm test`.

| Tipo | Onde | Quantos | Resultado |
|---|---|---|---|
| Fórmulas da calculadora | `test/precificacao.test.js` | 12 | 12 passaram |
| Rotas da API (casos de erro) | `test/rotas-precificacao.test.js` | 22 | 22 passaram |
| Telas no navegador | Chrome, com uma API simulada (fora do repositório) | 101 verificações | todas passaram |
| PDF | Chrome e Edge | 14 verificações em cada | todas passaram |
| Todas as telas do app nas 3 plataformas | Chrome (web, desktop e app) | 21 telas × 3 | abriram sem erro de JavaScript |
| SQL no MySQL de verdade | banco local ou da escola | - | **pendente** (o PC só tem o Workbench, sem o servidor MySQL) |

Os testes das rotas usam um banco simulado: conferem as regras de cada rota (status, mensagens e se toda
consulta filtra pelo usuário logado), mas não o SQL rodando no MySQL. Isso ainda precisa ser feito com a
migração 002 aplicada.

## 1. Fórmulas (exemplo do documento)

| Caso | Entrada | Esperado | Obtido |
|---|---|---|---|
| Custo fixo mensal | 180 + 220 + 250 mensais, 120 anual, 600 único | R$ 710,00 | R$ 710,00 |
| Custo da hora | CFM 710, pró-labore 3.000, 120 h | R$ 30,92 | R$ 30,92 |
| Preço por hora | i = 6%, m = 30% | 32,89 / 48,31 / 62,80 | 32,89 / 48,31 / 62,80 |
| Serviço | 20 h + R$ 90, prazo 15 dias | 753,55 / 1.106,77 / 1.438,80 | 753,55 / 1.106,77 / 1.438,80 |
| Serviço urgente | prazo menor que 7 dias | ideal e premium + 15%, mínimo igual | ok |
| Produto | R$ 40 + R$ 5 + 30 min, m = 40% | 64,32 / 111,96 / 145,55 | 64,32 / 111,96 / 145,55 |
| Markup divisor | custo 100, i = 6%, m = 30% | preço 156,25; lucro 46,88 (30%) | ok |
| Imposto + margem | 20% + 70% | erro "abaixo de 90%" | erro |
| Custo zero | sem custos e sem pró-labore | erro pedindo para cadastrar | erro |
| Total da proposta | 2 × 150,50 + 1,5 × 0,10 | R$ 301,15 | R$ 301,15 |
| Taxa de conversão | 3 aceitas, 1 recusada / nenhuma decidida | 75% / "-" | 75% / null |

## 2. Rotas da API

| Caso | Esperado | Obtido |
|---|---|---|
| Qualquer rota com login, sem token | 401 | 401 |
| Editar/excluir custo de outra pessoa | 404 | 404 |
| Ver/editar/mudar status/excluir/novo link de proposta de outra pessoa | 404 "não encontrada" | 404 |
| Toda consulta em custos, propostas e config leva o id de quem está logado | sim | sim |
| Custo com valor negativo, sem descrição, periodicidade inválida, 3 casas, texto no valor | 400 com mensagem | 400 |
| Custo variável com data inexistente (30/02) ou em outro formato | 400 | 400 |
| Custo variável com projeto de outra pessoa | 400 "Projeto não encontrado." | 400 |
| Configuração com imposto + margem ≥ 90% | 400 | 400 |
| Proposta sem cliente, sem título, e-mail inválido, item sem descrição ou negativo | 400 | 400 |
| Editar proposta aceita ou recusada | 409 | 409 |
| Rascunho → aceita, aceita → rascunho, recusada → enviada | 409 | 409 |
| Usuária marcando "visualizada" | 400 | 400 |
| Enviar proposta sem itens | 400 | 400 |
| Excluir proposta que não é rascunho | 409 | 409 |
| Free: 6ª proposta do mês e funil | 403 `limite_plano` | 403 |
| Link com token inválido ("abc", maiúsculas, 31 caracteres, SQL) | 404 sem consultar o banco | 404 |
| Link de rascunho / aceitar rascunho | 404 | 404 |
| JSON público | sem id, usuario_id, e-mails, token e motivo | ok |
| Abrir o link duas vezes | visualizada só na 1ª; visualizada_em não muda | ok |
| Aceitar e depois recusar a mesma proposta | 200, depois 409 | 200, 409 |
| Recusar com motivo | grava o motivo | ok |
| Aceitar proposta vencida (o MySQL calcula `vencida`) | 409 "venceu em dd/mm/aaaa" | 409 |
| `valida_ate` no editor e no link | texto no fuso do banco ("2026-12-26 14:14:38"), sem `Z` | ok |
| Datas de envio, aceite e recusa | gravadas com `NOW()` do MySQL, nunca com a hora do servidor da API | ok |
| `/precificacao/resumo` sem `?mes=` | mês atual vem do banco (`CURRENT_DATE`) | ok |

## 3. Telas (Chrome, Web e App)

| Tela | O que foi verificado | Resultado |
|---|---|---|
| Custos | listar, total mensal (anual/único ÷ 12), adicionar, editar, excluir, erro da API no pop-up, filtro de mês, projeto da API, texto do usuário escapado | 19 de 19 |
| Calculadora | campos automáticos, configuração, 3 abas com os números do documento, urgência, erro de horas, "Usar na proposta" | 20 de 20 |
| Funil | 5 colunas com soma, taxa de conversão, filtros, nova proposta, item da calculadora, select de status no app, limites do Free | 19 de 19 |
| Editor | carregar, itens editáveis, total ao vivo, salvar, erro de item, item da calculadora, copiar link (marca enviada), aviso de que o cliente vê a mudança, validade em dd/mm/aaaa, novo link, somente leitura quando aceita, excluir | 27 de 27 |
| Página pública | sem login, visualizada ao abrir, aceitar, recusar com motivo, rascunho e token inválido, marca do Free, celular | 16 de 16 |
| PDF (Chrome e Edge) | só a proposta no papel, condições (validade), sem botões e menus, nome do arquivo, `?imprimir=1`, não muda o status, modo escuro, 2 páginas sem cortar linha | 14 de 14 em cada |
