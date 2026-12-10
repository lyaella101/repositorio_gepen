-- Reportes: problemas que estudantes apontam nas recomendações do catálogo.
-- Rodar depois de 01_schema.sql e 02_seed.sql (em bancos que já existem,
-- basta rodar este arquivo uma vez).
--
-- Um "reporte" é um envio. Cada envio marca um ou mais aspectos
-- (link, tipo, categoria, tags, nível, idioma, texto, inadequado, outro),
-- guardados em "reporte_item", com a sugestão de valor correto quando houver.
-- Nenhum reporte muda a recomendação sozinho: quem decide é a equipe.

CREATE TABLE reporte (
    id SERIAL PRIMARY KEY,
    card_id INTEGER NOT NULL REFERENCES card(id) ON DELETE CASCADE,
    -- "publico": enviado por alguém no catálogo; "automatico": verificação de links
    origem VARCHAR(20) NOT NULL DEFAULT 'publico'
        CHECK (origem IN ('publico', 'automatico')),
    comentario TEXT CHECK (comentario IS NULL OR LENGTH(comentario) <= 500),
    -- Hash (SHA-256 com segredo) do IP de quem enviou. O IP em si não é guardado.
    ip_hash CHAR(64),
    situacao VARCHAR(20) NOT NULL DEFAULT 'novo'
        CHECK (situacao IN ('novo', 'em_analise', 'resolvido', 'descartado')),
    -- Resultado do teste automático do link, quando o reporte fala do link
    link_verificacao VARCHAR(20)
        CHECK (link_verificacao IN ('quebrado', 'ok', 'indeterminado')),
    link_detalhe VARCHAR(120),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    tratado_por INTEGER REFERENCES administrador(id) ON DELETE SET NULL,
    tratado_em TIMESTAMPTZ,
    motivo_descarte TEXT CHECK (motivo_descarte IS NULL OR LENGTH(motivo_descarte) <= 300)
);

CREATE INDEX reporte_card_situacao_idx ON reporte (card_id, situacao);
CREATE INDEX reporte_ip_criado_idx ON reporte (ip_hash, criado_em);

CREATE TABLE reporte_item (
    reporte_id INTEGER NOT NULL REFERENCES reporte(id) ON DELETE CASCADE,
    aspecto VARCHAR(20) NOT NULL
        CHECK (aspecto IN ('link', 'tipo', 'categoria', 'tags', 'nivel',
                           'idioma', 'texto', 'inadequado', 'outro')),
    -- Sugestões de valor correto (todas opcionais)
    sugestao_tipo_id INTEGER REFERENCES tipo(id) ON DELETE SET NULL,
    sugestao_categoria_id INTEGER REFERENCES categoria(id) ON DELETE SET NULL,
    sugestao_nivel_id INTEGER REFERENCES nivel(id) ON DELETE SET NULL,
    sugestao_idioma VARCHAR(20)
        CHECK (sugestao_idioma IN ('Japonês', 'Português', 'Inglês', 'Outro')),
    sugestao_url VARCHAR(2048) CHECK (sugestao_url ~* '^https?://[^\s]+$'),
    sugestao_tags INTEGER[] CHECK (cardinality(sugestao_tags) <= 5),
    PRIMARY KEY (reporte_id, aspecto)
);
