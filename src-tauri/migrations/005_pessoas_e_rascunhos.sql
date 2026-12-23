-- One record per person related to a patient, shared by the registration and the anamnesis.
CREATE TABLE pessoas_paciente (
  id TEXT NOT NULL PRIMARY KEY CHECK(length(id) > 0),
  paciente INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
  nome TEXT NOT NULL DEFAULT '',
  parentesco TEXT NOT NULL DEFAULT '',
  telefone TEXT,
  cpf TEXT CHECK(length(cpf) = 11 AND cpf NOT GLOB '*[^0-9]*'),
  idade INTEGER CHECK(idade BETWEEN 0 AND 120),
  ocupacao TEXT NOT NULL DEFAULT '',
  faz_atendimento INTEGER NOT NULL DEFAULT 0 CHECK(faz_atendimento IN (0,1)),
  familiar INTEGER NOT NULL DEFAULT 0 CHECK(familiar IN (0,1)),
  responsavel_legal INTEGER NOT NULL DEFAULT 0 CHECK(responsavel_legal IN (0,1)),
  responsavel_pagamento INTEGER NOT NULL DEFAULT 0 CHECK(responsavel_pagamento IN (0,1)),
  emergencia INTEGER NOT NULL DEFAULT 0 CHECK(emergencia IN (0,1)),
  criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
) STRICT;
CREATE INDEX pessoas_por_paciente ON pessoas_paciente(paciente);
CREATE UNIQUE INDEX um_pagador_por_paciente ON pessoas_paciente(paciente) WHERE responsavel_pagamento = 1;

INSERT INTO pessoas_paciente(id,paciente,nome,parentesco,idade,ocupacao,faz_atendimento,familiar,criado_em,atualizado_em)
SELECT lower(hex(randomblob(16))),a.paciente,f.nome,f.parentesco,f.idade,f.ocupacao,f.faz_atendimento,1,f.criado_em,f.atualizado_em
FROM familiares f JOIN anamneses a ON a.id=f.anamnese
ORDER BY f.id;

-- A payer who is already listed as a relative becomes a single person.
UPDATE pessoas_paciente
SET responsavel_pagamento = 1,
    cpf = (SELECT p.responsavel_cpf FROM pacientes p WHERE p.id = pessoas_paciente.paciente)
WHERE rowid IN (
  SELECT min(x.rowid) FROM pessoas_paciente x JOIN pacientes p ON p.id = x.paciente
  WHERE length(trim(coalesce(p.responsavel_nome,''))) > 0
    AND lower(trim(x.nome)) = lower(trim(p.responsavel_nome))
  GROUP BY x.paciente
);
INSERT INTO pessoas_paciente(id,paciente,nome,cpf,responsavel_pagamento)
SELECT lower(hex(randomblob(16))),p.id,
       coalesce(nullif(trim(p.responsavel_nome),''),'Responsável pelo pagamento'),
       p.responsavel_cpf,1
FROM pacientes p
WHERE (length(trim(coalesce(p.responsavel_nome,''))) > 0 OR p.responsavel_cpf IS NOT NULL)
  AND NOT EXISTS (SELECT 1 FROM pessoas_paciente x WHERE x.paciente = p.id AND x.responsavel_pagamento = 1);

DROP TABLE familiares;
ALTER TABLE pacientes DROP COLUMN responsavel_nome;
ALTER TABLE pacientes DROP COLUMN responsavel_cpf;

-- Rebuilt to raise the notes limit and to add the reminder for the next session.
DROP TRIGGER preservar_registro;
CREATE TABLE registros_novos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  paciente INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
  sessao INTEGER UNIQUE REFERENCES sessoes(id) ON DELETE SET NULL,
  data TEXT NOT NULL CHECK (date(data, '+0 days') IS data),
  chegou TEXT,
  humor TEXT,
  saiu TEXT,
  demanda TEXT NOT NULL CHECK (length(trim(demanda)) BETWEEN 1 AND 255),
  anotacoes TEXT NOT NULL DEFAULT '' CHECK (length(anotacoes) <= 20000),
  retomar TEXT NOT NULL DEFAULT '' CHECK (length(retomar) <= 1000),
  editado_em TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
) STRICT;
INSERT INTO registros_novos(id,paciente,sessao,data,chegou,humor,saiu,demanda,anotacoes,editado_em,criado_em,atualizado_em)
SELECT id,paciente,sessao,data,chegou,humor,saiu,demanda,anotacoes,editado_em,criado_em,atualizado_em FROM registros_sessao;
DROP TABLE registros_sessao;
ALTER TABLE registros_novos RENAME TO registros_sessao;
CREATE INDEX historico_paciente ON registros_sessao(paciente, data DESC, id DESC);
CREATE TRIGGER registro_paciente_correto BEFORE INSERT ON registros_sessao
WHEN NEW.sessao IS NOT NULL AND NOT EXISTS (SELECT 1 FROM sessoes WHERE id=NEW.sessao AND paciente=NEW.paciente)
BEGIN
  SELECT RAISE(ABORT, 'Sessão de outro paciente');
END;
CREATE TRIGGER registro_vinculo_correto BEFORE UPDATE OF paciente,sessao ON registros_sessao
WHEN NEW.sessao IS NOT NULL AND NOT EXISTS (SELECT 1 FROM sessoes WHERE id=NEW.sessao AND paciente=NEW.paciente)
BEGIN
  SELECT RAISE(ABORT, 'Sessão de outro paciente');
END;
CREATE TRIGGER preservar_registro BEFORE UPDATE OF paciente ON sessoes WHEN EXISTS
 (SELECT 1 FROM registros_sessao WHERE sessao=OLD.id AND paciente<>NEW.paciente)
 BEGIN SELECT RAISE(ABORT,'Registro vinculado'); END;

-- Unfinished notes. The saved record stays untouched until the user saves.
CREATE TABLE rascunhos_registro (
  id TEXT NOT NULL PRIMARY KEY CHECK(length(id) > 0),
  paciente INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
  registro INTEGER UNIQUE REFERENCES registros_sessao(id) ON DELETE CASCADE,
  dados TEXT NOT NULL CHECK(json_valid(dados)),
  criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
) STRICT;
CREATE INDEX rascunhos_por_paciente ON rascunhos_registro(paciente);
