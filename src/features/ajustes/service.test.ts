import { expect, it } from "vitest";
import { bancoTeste } from "@/shared/db/teste";
import {
  carregarProfissional,
  carregarTema,
  salvarProfissional,
  salvarTema,
} from "./service";

bancoTeste();

it("salva os dados da profissional e o tema escolhido", async () => {
  expect(await carregarProfissional()).toEqual({
    nome: "",
    crp: "",
    tempo_bloqueio: 10,
  });
  expect(await carregarTema()).toBe("auto");

  await salvarProfissional({
    nome: "Ana Souza",
    crp: "06/12345",
    tempo_bloqueio: 15,
  });
  await salvarTema("escuro");

  expect(await carregarProfissional()).toEqual({
    nome: "Ana Souza",
    crp: "06/12345",
    tempo_bloqueio: 15,
  });
  expect(await carregarTema()).toBe("escuro");
  expect(() => salvarTema("outro")).toThrow();
});
