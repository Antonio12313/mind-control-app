import { z } from "zod";
import * as repo from "./repository";

export type Exemplo = { id: number; nome: string };

/** Follows what the person creates, so that only the example can be erased. */
export async function acompanharExemplo() {
  const antes = new Set(await repo.idsPacientes());
  let exemplo: Exemplo | undefined;
  return {
    get exemplo() {
      return exemplo;
    },
    async procurarPaciente() {
      const id = (await repo.idsPacientes()).find((v) => !antes.has(v));
      if (id && !exemplo)
        exemplo = { id, nome: (await repo.nomePaciente(id)) ?? "" };
      return exemplo;
    },
    async sessao() {
      return exemplo && repo.sessaoDoPaciente(exemplo.id);
    },
  };
}

/** Erases the example patient with sessions, records and payments. */
export const apagarExemplo = (id: number) =>
  repo.apagarTudo(z.int().positive().parse(id));
