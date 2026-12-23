import { DatabaseSync } from "node:sqlite";
import { beforeEach, afterEach } from "vitest";
import { instalarBanco } from "./index";
import schema from "../../../src-tauri/migrations/001_inicial.sql?raw";
import config from "../../../src-tauri/migrations/002_configuracoes.sql?raw";
import convenios from "../../../src-tauri/migrations/003_convenios.sql?raw";
import lancamentosConvenio from "../../../src-tauri/migrations/004_lancamentos_convenio.sql?raw";
import pessoas from "../../../src-tauri/migrations/005_pessoas_e_rascunhos.sql?raw";
import semResponsavel from "../../../src-tauri/migrations/006_sem_responsavel.sql?raw";
import risco from "../../../src-tauri/migrations/007_avaliacoes_risco.sql?raw";
export function bancoTeste() {
  let db: DatabaseSync;
  beforeEach(() => {
    db = new DatabaseSync(":memory:");
    db.exec(
      "PRAGMA foreign_keys=ON;" +
        schema +
        config +
        convenios +
        lancamentosConvenio +
        pessoas +
        semResponsavel +
        risco,
    );
    instalarBanco({
      async consultar(sql, params) {
        return db.prepare(sql).all(...params);
      },
      async executarTransacao(comandos) {
        db.exec("BEGIN");
        try {
          for (const { sql, params } of comandos)
            db.prepare(sql).run(...params);
          db.exec("COMMIT");
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
      },
    });
  });
  afterEach(() => db.close());
}
