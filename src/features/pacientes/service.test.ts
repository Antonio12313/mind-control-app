import { it, expect } from "vitest";
import { bancoTeste } from "@/shared/db/teste";
import {
  cadastrarRapido,
  nomeRepetido,
  arquivar,
  excluirPaciente,
  filtrar,
  pacientes,
  salvarPaciente,
  salvarSemResponsavel,
} from "./service";
import { idade } from "@/shared/datas";
import { salvarAnamnese } from "../prontuario/service";
import { listarConvenios, salvarConvenio } from "../convenios/service";
bancoTeste();

it("normaliza antes de comparar CPF e permite manter o próprio número", async () => {
  await salvarPaciente({
    nome: "Ana",
    cpf: "529.982.247-25",
    valor_sessao: "200,20",
  });
  expect((await pacientes())[0]).toMatchObject({
    cpf: "52998224725",
    valor_sessao: 20020,
  });
  await expect(
    salvarPaciente({ nome: "Outro", cpf: "52998224725" }),
  ).rejects.toThrow("já está cadastrado");
  await salvarPaciente({ nome: "Ana", cpf: "52998224725" }, 1);
  for (const cpf of ["52998224724", "111.111.111-11", "123", "a52998224725"])
    await expect(salvarPaciente({ nome: "Outro", cpf })).rejects.toThrow(
      "11 dígitos",
    );
});
it("busca por nome social e arquiva sem perder o prontuário", async () => {
  await salvarPaciente({ nome: "Ana", nome_social: "Célia" });
  await salvarPaciente({ nome: "Outro", cpf: "" });
  await excluirPaciente(2);
  await salvarAnamnese(1, { queixa: "Em andamento" });
  expect(
    filtrar(await pacientes(), "celia", "", "Pendente", false),
  ).toHaveLength(1);
  await arquivar(1, true);
  expect(filtrar(await pacientes(), "", "", "", false)).toHaveLength(0);
  expect(filtrar(await pacientes(), "", "", "", true)).toHaveLength(1);
  await expect(excluirPaciente(1)).rejects.toThrow("histórico");
  await arquivar(1, false);
  expect((await pacientes())[0].rascunho).toBe(1);
});
it("exige nome, dados válidos e nome do convênio", async () => {
  for (const dados of [
    { nome: " " },
    { tipo: "Convênio" },
    { email: "abc" },
    { nascimento: "2025-02-29" },
    { valor_sessao: "100000" },
  ])
    await expect(salvarPaciente({ nome: "Ana", ...dados })).rejects.toThrow();
  expect(idade("1999-08-01", "2026-07-31")).toBe("26 anos");
  expect(idade("1999-08-01", "2026-08-01")).toBe("27 anos");
});

it("vincula o paciente ao convênio cadastrado e usa os dados do convênio", async () => {
  await salvarConvenio({
    nome: "Bradesco Saúde",
    valor_sessao: "13,00",
    duracao_sessao: 30,
    prazo_dias: 30,
  });
  const [convenio] = await listarConvenios();
  await salvarPaciente({
    nome: "Clara",
    tipo: "Convênio",
    convenio_id: String(convenio.id),
    valor_sessao: "999,00",
  });
  const p = (await pacientes())[0];
  expect(p).toMatchObject({
    tipo: "Convênio",
    convenio_id: convenio.id,
    convenio_nome: "Bradesco Saúde",
    valor_sessao: null,
  });
  await expect(
    salvarPaciente({ nome: "Outro", tipo: "Convênio", convenio_id: 999 }),
  ).rejects.toThrow("indisponível");
  await salvarPaciente({ nome: "Clara", tipo: "Particular" }, p.id);
  expect((await pacientes())[0]).toMatchObject({
    tipo: "Particular",
    convenio_id: null,
    convenio_nome: null,
  });
});

it("aceita menor sem responsável e preserva o motivo ao editar o cadastro", async () => {
  const menor = { nome: "Lia", nascimento: "2015-03-10" };
  await salvarPaciente(menor);
  expect((await pacientes())[0].sem_responsavel).toBeNull();
  await salvarPaciente(
    { ...menor, nome: "Rui" },
    undefined,
    undefined,
    "Vem sozinho",
  );
  await salvarPaciente({ ...menor, nome: "Rui Silva" }, 2);
  expect((await pacientes(2))[0]).toMatchObject({
    nome: "Rui Silva",
    sem_responsavel: "Vem sozinho",
  });
  await salvarSemResponsavel(2, " ");
  expect((await pacientes(2))[0].sem_responsavel).toBeNull();
});

it("cadastra rápido só com nome e telefone e reconhece nome repetido", async () => {
  await salvarPaciente({ nome: "Ana" });
  const id = await cadastrarRapido("José Lima", "");
  expect((await pacientes(id))[0]).toMatchObject({
    nome: "José Lima",
    telefone: null,
    tipo: "Particular",
  });
  expect(await nomeRepetido(" jose lima ")).toBe(true);
  expect(await nomeRepetido("José")).toBe(false);
  await expect(cadastrarRapido(" ", "")).rejects.toThrow("nome");
  await expect(cadastrarRapido("Rui", "123")).rejects.toThrow("DDD");
});
