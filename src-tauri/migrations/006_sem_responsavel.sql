-- Reason and measures taken when a minor is seen without a legal guardian.
ALTER TABLE pacientes ADD COLUMN sem_responsavel TEXT CHECK(length(sem_responsavel) <= 1000);
