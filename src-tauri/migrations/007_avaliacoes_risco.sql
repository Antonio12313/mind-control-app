-- Dated suicide risk assessments, with the measures taken.
CREATE TABLE avaliacoes_risco (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  paciente INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
  data TEXT NOT NULL CHECK (date(data, '+0 days') IS data),
  nivel TEXT NOT NULL CHECK (nivel IN ('Sem risco identificado','Baixo','Moderado','Alto')),
  observado TEXT NOT NULL DEFAULT '' CHECK (length(observado) <= 5000),
  conduta TEXT NOT NULL DEFAULT '' CHECK (length(conduta) <= 5000),
  editado_em TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  CHECK (nivel = 'Sem risco identificado' OR length(trim(conduta)) > 0)
) STRICT;
CREATE INDEX risco_por_paciente ON avaliacoes_risco(paciente, data DESC, id DESC);

-- When the anamnesis answer about risk last changed.
ALTER TABLE anamneses ADD COLUMN risco_em TEXT;
UPDATE anamneses SET risco_em = atualizado_em WHERE risco IS NOT NULL;
CREATE TRIGGER anamnese_risco_novo AFTER INSERT ON anamneses WHEN NEW.risco IS NOT NULL
BEGIN
  UPDATE anamneses SET risco_em = datetime('now','localtime') WHERE id = NEW.id;
END;
CREATE TRIGGER anamnese_risco_mudou AFTER UPDATE OF risco ON anamneses WHEN NEW.risco IS NOT OLD.risco
BEGIN
  UPDATE anamneses SET risco_em = datetime('now','localtime') WHERE id = NEW.id;
END;

-- The latest assessment rules, unless the anamnesis reported a risk after it.
CREATE VIEW risco_atual AS
SELECT p.id AS paciente,
  CASE WHEN v.id IS NULL OR (a.risco = 1 AND (a.risco_em >= v.criado_em OR date(a.risco_em) > v.data))
    THEN a.risco ELSE v.nivel <> 'Sem risco identificado' END AS risco,
  CASE WHEN a.risco = 1 AND (a.risco_em >= v.criado_em OR date(a.risco_em) > v.data)
    THEN NULL ELSE v.nivel END AS nivel
FROM pacientes p
LEFT JOIN anamneses a ON a.paciente = p.id
LEFT JOIN avaliacoes_risco v ON v.id = (
  SELECT x.id FROM avaliacoes_risco x WHERE x.paciente = p.id ORDER BY x.data DESC, x.id DESC LIMIT 1
);
