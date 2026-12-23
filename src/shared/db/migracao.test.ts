import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";
import inicial from "../../../src-tauri/migrations/001_inicial.sql?raw";
import config from "../../../src-tauri/migrations/002_configuracoes.sql?raw";
import convenios from "../../../src-tauri/migrations/003_convenios.sql?raw";
import lancamentos from "../../../src-tauri/migrations/004_lancamentos_convenio.sql?raw";
import pessoas from "../../../src-tauri/migrations/005_pessoas_e_rascunhos.sql?raw";

it("migra família, responsáveis e registros existentes sem perder dados", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(
    "PRAGMA foreign_keys=ON;" + inicial + config + convenios + lancamentos,
  );
  db.exec(`
    INSERT INTO pacientes(id,nome,responsavel_nome,responsavel_cpf) VALUES
      (1,'A',' maria ','52998224725'),(2,'B','Tio',NULL),(3,'C',NULL,'11144477735'),(4,'D',NULL,NULL);
    INSERT INTO anamneses(id,paciente,queixa) VALUES(10,1,'Sono');
    INSERT INTO familiares(anamnese,nome,idade,parentesco,ocupacao,faz_atendimento) VALUES
      (10,'Maria',40,'Mãe','Médica',1),(10,'José',42,'Pai','',0);
    INSERT INTO sessoes(id,paciente,data,inicio,status) VALUES(5,1,'2026-01-10',500,'Realizada');
    INSERT INTO registros_sessao(id,paciente,sessao,data,humor,demanda,anotacoes,editado_em) VALUES
      (7,1,5,'2026-01-10','Bem','Sono','Texto','2026-01-11');
  `);
  db.exec("BEGIN;" + pessoas + "COMMIT;");
  const ler = (sql: string) => db.prepare(sql).all();
  expect(
    ler(
      "SELECT paciente,nome,idade,cpf,familiar,responsavel_pagamento pagador FROM pessoas_paciente ORDER BY rowid",
    ),
  ).toMatchObject([
    {
      paciente: 1,
      nome: "Maria",
      idade: 40,
      cpf: "52998224725",
      familiar: 1,
      pagador: 1,
    },
    { paciente: 1, nome: "José", cpf: null, familiar: 1, pagador: 0 },
    { paciente: 2, nome: "Tio", familiar: 0, pagador: 1 },
    {
      paciente: 3,
      nome: "Responsável pelo pagamento",
      cpf: "11144477735",
      pagador: 1,
    },
  ]);
  expect(ler("SELECT * FROM registros_sessao")).toMatchObject([
    {
      id: 7,
      sessao: 5,
      humor: "Bem",
      anotacoes: "Texto",
      retomar: "",
      editado_em: "2026-01-11",
    },
  ]);
  expect(ler("SELECT queixa FROM anamneses")).toMatchObject([
    { queixa: "Sono" },
  ]);
  expect(ler("PRAGMA foreign_key_check")).toHaveLength(0);
  expect(() => db.exec("UPDATE sessoes SET paciente=2 WHERE id=5")).toThrow(
    "Registro vinculado",
  );
  db.close();
});
