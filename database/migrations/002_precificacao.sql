-- ============================================================
-- VENTURI — Migração 002: Módulo de Precificação
-- Depende de: venturi_schema.sql (rode aquele primeiro)
--
-- O que muda:
--   1. propostas: datas de cada etapa do funil, validade, motivo da
--      recusa e updated_at
--   2. índices para os filtros por mês (funil e custos variáveis)
--   3. tabela nova config_precificacao (parâmetros da calculadora)
--
-- COMO RODAR: selecione o banco antes (no Workbench, clique duas vezes
-- no schema; no terminal, USE nome_do_banco;). Este arquivo NÃO tem USE
-- de propósito: local o banco se chama "venturi", mas no MySQL da escola
-- ele se chama "cl205220".
-- Rode UMA vez só. Para desfazer, veja o bloco no fim do arquivo.
-- ============================================================

-- ------------------------------------------------------------
-- 1. propostas: etapas do funil
--    rascunho -> enviada (enviada_em) -> visualizada (visualizada_em)
--    -> aceita (aceita_em) | recusada (recusada_em + motivo_recusa)
-- ------------------------------------------------------------
ALTER TABLE propostas
    ADD COLUMN validade_dias  SMALLINT      NOT NULL DEFAULT 15 AFTER texto_intro,   -- dias que a proposta vale depois de enviada
    ADD COLUMN enviada_em     DATETIME      NULL AFTER token_publico,
    ADD COLUMN updated_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
                                            ON UPDATE CURRENT_TIMESTAMP AFTER created_at;

-- Separado do ALTER de cima para as colunas ficarem na ordem certa
-- (enviada_em, visualizada_em, aceita_em, recusada_em, motivo_recusa)
ALTER TABLE propostas
    ADD COLUMN recusada_em    DATETIME      NULL AFTER aceita_em,
    ADD COLUMN motivo_recusa  VARCHAR(500)  NULL AFTER recusada_em;                 -- opcional, o cliente escreve no link público

-- ------------------------------------------------------------
-- 2. Índices para os filtros por mês
-- ------------------------------------------------------------
-- Funil filtrado por período: WHERE usuario_id = ? AND created_at BETWEEN ...
CREATE INDEX idx_propostas_usuario_created ON propostas (usuario_id, created_at);

-- Custos variáveis do mês: WHERE usuario_id = ? AND data BETWEEN ...
CREATE INDEX idx_custos_var_usuario_data ON custos_variaveis (usuario_id, data);

-- ------------------------------------------------------------
-- 3. config_precificacao: 1 linha por usuário
--    Se o usuário ainda não tiver linha, a API usa os valores DEFAULT.
-- ------------------------------------------------------------
CREATE TABLE config_precificacao (
    usuario_id    CHAR(36)       NOT NULL,
    pro_labore    DECIMAL(10,2)  NOT NULL DEFAULT 0,       -- quanto quer receber por mês pelo próprio trabalho
    horas_mes     SMALLINT       NOT NULL DEFAULT 120,     -- horas produtivas (cobráveis) no mês
    imposto_pct   DECIMAL(5,2)   NOT NULL DEFAULT 6.00,    -- % de imposto sobre o preço
    margem_pct    DECIMAL(5,2)   NOT NULL DEFAULT 30.00,   -- margem de lucro padrão
    updated_at    DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (usuario_id),
    CONSTRAINT fk_config_prec_usuario
        FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- FIM. Total agora: 22 tabelas.
--
-- PARA DESFAZER (só se precisar voltar atrás):
--   DROP TABLE config_precificacao;
--   DROP INDEX idx_custos_var_usuario_data ON custos_variaveis;
--   DROP INDEX idx_propostas_usuario_created ON propostas;
--   ALTER TABLE propostas
--       DROP COLUMN motivo_recusa, DROP COLUMN recusada_em,
--       DROP COLUMN updated_at, DROP COLUMN enviada_em, DROP COLUMN validade_dias;
-- ============================================================
