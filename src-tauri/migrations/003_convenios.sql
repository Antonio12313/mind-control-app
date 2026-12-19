CREATE TABLE convenios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK(length(trim(nome)) BETWEEN 1 AND 255),
  valor_sessao INTEGER NOT NULL CHECK(valor_sessao BETWEEN 1 AND 9999999),
  duracao_sessao INTEGER NOT NULL DEFAULT 30 CHECK(duracao_sessao BETWEEN 1 AND 480),
  prazo_dias INTEGER CHECK(prazo_dias IS NULL OR prazo_dias BETWEEN 0 AND 3650),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK(ativo IN (0,1)),
  criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
) STRICT;

ALTER TABLE pacientes ADD COLUMN convenio_id INTEGER REFERENCES convenios(id);

INSERT INTO convenios(nome, valor_sessao, duracao_sessao, prazo_dias)
SELECT trim(convenio_nome),
       MAX(CASE WHEN coalesce(valor_sessao, 0) > 0 THEN valor_sessao ELSE 1 END),
       30,
       MAX(prazo_convenio_dias)
FROM pacientes
WHERE tipo = 'Convênio'
  AND length(trim(coalesce(convenio_nome, ''))) > 0
GROUP BY lower(trim(convenio_nome));

UPDATE pacientes
SET convenio_id = (
  SELECT id FROM convenios
  WHERE lower(convenios.nome) = lower(trim(pacientes.convenio_nome))
)
WHERE tipo = 'Convênio' AND convenio_id IS NULL;

UPDATE pacientes SET valor_sessao = NULL WHERE tipo = 'Convênio';
