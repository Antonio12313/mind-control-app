ALTER TABLE lancamentos ADD COLUMN convenio_id INTEGER REFERENCES convenios(id);

UPDATE lancamentos
SET convenio_id = (
  SELECT convenio_id FROM pacientes WHERE pacientes.id = lancamentos.paciente
)
WHERE convenio_id IS NULL
  AND paciente IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM pacientes
    WHERE pacientes.id = lancamentos.paciente
      AND pacientes.tipo = 'Convênio'
      AND pacientes.convenio_id IS NOT NULL
  );
