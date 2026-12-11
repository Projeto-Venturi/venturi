# Fórmulas da Calculadora de Preço

As fórmulas ficam em [`src/lib/precificacao.js`](../src/lib/precificacao.js), como funções puras, e são
testadas em [`test/precificacao.test.js`](../test/precificacao.test.js) com o exemplo da seção 4.
O cálculo é sempre feito na API (`POST /precificacao/calcular`). Assim a web, o desktop e o app mostram o mesmo número.

Base: método do markup divisor (SEBRAE, "Como calcular o preço de venda"; BRUNI & FAMÁ, *Gestão de custos e formação de preços*).

## 1. Variáveis

| Símbolo | Significado | De onde vem |
|---|---|---|
| CFM | Custo fixo mensal | `custos_fixos` com `ativo = 1` (fórmula 1) |
| PL | Pró-labore: quanto a pessoa quer receber por mês pelo próprio trabalho | `config_precificacao.pro_labore` |
| H | Horas produtivas (cobráveis) no mês. Não é o total trabalhado: tira reuniões, administração, divulgação | `config_precificacao.horas_mes` |
| i | Imposto sobre o preço, em decimal (6% = 0,06) | `config_precificacao.imposto_pct / 100` |
| m | Margem de lucro sobre o preço, em decimal | tela; padrão `config_precificacao.margem_pct / 100` |
| p | Acréscimo da faixa premium: 0,30 | constante `PREMIUM` |
| CV | Custos variáveis do serviço | `custos_variaveis` do projeto escolhido + custos extras digitados |

## 2. Fórmulas

**(1) Custo fixo mensal.** O custo anual e o custo único são diluídos em 12 meses.

    CFM = Σ mensais + Σ anuais ÷ 12 + Σ únicos ÷ 12

**(2) Custo da hora**

    CH = (CFM + PL) ÷ H

**(3) Preço pelo markup divisor**

    Preço(c, m) = c ÷ (1 − i − m)        com i + m < 0,90

**(4) As 3 faixas** (c = custo base do tipo escolhido)

    Mínimo  = c ÷ (1 − i)            ponto de equilíbrio: paga o custo e o imposto, lucro zero
    Ideal   = c ÷ (1 − i − m)
    Premium = Ideal × (1 + p)

**(5) Custo base de cada tipo**

    Por hora:      c = CH
    Por serviço:   c = horas_estimadas × CH + CV
                   urgência: prazo menor que 7 dias → Ideal e Premium × 1,15 (o Mínimo não muda)
    Por produto:   c = material + outros_diretos + (minutos_producao ÷ 60) × CH     (por unidade)

No produto, o tempo de produção já carrega o custo fixo e o pró-labore pela CH.

**(6) Proposta**

    item.valor_total     = quantidade × valor_unitario
    proposta.valor_total = Σ item.valor_total

**(7) Funil**

    Taxa de conversão = aceitas ÷ (aceitas + recusadas) × 100

Conta só as propostas já decididas no período. Sem nenhuma decidida, a API devolve `null` e a tela mostra "-".

**Arredondamento:** as contas usam todas as casas e só o resultado final é arredondado para centavos.

## 3. Regras

| Regra | Resposta da API |
|---|---|
| i + m precisa ficar abaixo de 90% | 400 "Imposto + margem precisam ficar abaixo de 90%." |
| Imposto e margem não podem ser negativos | 400 |
| H maior que zero (1 a 744 horas) | 400 |
| Custo base zero (sem custos fixos, sem pró-labore e sem custos diretos) | 400 "O custo deu R$ 0,00. Cadastre seus custos fixos ou informe o pró-labore..." |
| Custo único conta como despesa por 12 meses | (cálculo) |

## 4. Por que markup divisor, e não "custo × (1 + margem)"?

Com custo × 1,30 o lucro é 30% **do custo**, mas o imposto e a margem incidem sobre o **preço**.

Custo de R$ 100,00, imposto de 6% e margem de 30%:

| Método | Preço | Imposto (6% do preço) | Lucro | Lucro sobre o preço |
|---|---|---|---|---|
| Multiplicador: 100 × 1,30 | R$ 130,00 | R$ 7,80 | R$ 22,20 | 17% |
| Divisor: 100 ÷ (1 − 0,06 − 0,30) | R$ 156,25 | R$ 9,38 | R$ 46,88 | **30%** |

Só o divisor entrega a margem que a pessoa pediu.

## 5. Exemplo completo

Custos fixos cadastrados:

| Descrição | Valor | Periodicidade | Entra no mês |
|---|---|---|---|
| Assinatura de software | R$ 180,00 | mensal | R$ 180,00 |
| Internet e telefone | R$ 220,00 | mensal | R$ 220,00 |
| Contador | R$ 250,00 | mensal | R$ 250,00 |
| Domínio do site | R$ 120,00 | anual | R$ 10,00 |
| Cadeira de escritório | R$ 600,00 | único | R$ 50,00 |
| **CFM** | | | **R$ 710,00** |

Configuração: PL = R$ 3.000,00, H = 120 h, i = 6%, m = 30%, p = 30%.

Custo da hora: CH = (710,00 + 3.000,00) ÷ 120 = **R$ 30,92**

| Tipo | Custo base (c) | Mínimo | Ideal | Premium |
|---|---|---|---|---|
| Por hora | CH = R$ 30,92 | R$ 32,89/h | R$ 48,31/h | R$ 62,80/h |
| Serviço: 20 h + R$ 90,00 de variáveis, prazo de 15 dias | 20 × 30,92 + 90,00 = R$ 708,33 | R$ 753,55 | R$ 1.106,77 | R$ 1.438,80 |
| O mesmo serviço com prazo de 5 dias (urgente) | R$ 708,33 | R$ 753,55 | R$ 1.272,79 | R$ 1.654,62 |
| Produto: R$ 40,00 de material + R$ 5,00 de outros + 30 min, m = 40% | 40,00 + 5,00 + 15,46 = R$ 60,46 | R$ 64,32 | R$ 111,96 | R$ 145,55 |

Funil: 6 propostas aceitas e 2 recusadas no mês → taxa de conversão de 6 ÷ 8 × 100 = **75%**.

## 6. Pedindo o cálculo para a API

```http
POST /precificacao/calcular
{ "tipo": "servico", "horas": 20, "custos_extras": 90, "prazo_dias": 15 }
```

```json
{
  "tipo": "servico",
  "custo_base": 708.33,
  "faixas": { "minimo": 753.55, "ideal": 1106.77, "premium": 1438.8 },
  "detalhes": { "custo_fixo_mensal": 710, "pro_labore": 3000, "horas_mes": 120, "custo_hora": 30.92,
                "imposto_pct": 6, "margem_pct": 30, "horas": 20, "custos_variaveis_projeto": 0,
                "custos_extras": 90, "prazo_dias": 15, "urgente": false }
}
```

Com `projeto_id`, a API soma os custos variáveis daquele projeto (se o projeto for do usuário).
Com `margem_pct`, a margem daquele cálculo troca a da configuração.
