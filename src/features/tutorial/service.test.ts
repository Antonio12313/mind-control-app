import { expect, it } from "vitest";
import { bancoTeste } from "@/shared/db/teste";
import { consultar } from "@/shared/db";
import { cadastrarRapido, pacientes } from "@/features/pacientes/service";
import { agendar, concluir } from "@/features/agenda/service";
import { salvarRegistro, salvarRascunho } from "@/features/prontuario/service";
import { registro } from "@/features/prontuario/schema";
import { acompanharExemplo, apagarExemplo } from "./service";

bancoTeste();

const total = async (tabela: string) =>
  (await consultar<{ n: number }>(`SELECT count(*) n FROM ${tabela}`))[0].n;

async function atender(paciente: number, inicio: number) {
  await agendar({
    paciente,
    data: "2026-01-10",
    inicio,
    duracao: 50,
    valor: 15000,
    observacoes: "",
  });
  const [{ id }] = await consultar<{ id: number }>(
    "SELECT max(id) id FROM sessoes",
  );
  await salvarRegistro(
    paciente,
    registro.parse({ data: "2026-01-10", demanda: "Conversa", sessao: id }),
  );
  await concluir(id, 15000, {
    status: "Pago",
    data: "2026-01-10",
    conta: 1,
    forma: "Pix",
    origem: "Pessoa física",
  });
}

it("acompanha e apaga só o paciente criado no tutorial", async () => {
  const real = await cadastrarRapido("Pessoa Real", "");
  await atender(real, 540);
  const acompanhamento = await acompanharExemplo();
  expect(await acompanhamento.procurarPaciente()).toBeUndefined();

  const id = await cadastrarRapido("Paciente Exemplo", "");
  await cadastrarRapido("Cadastrado depois", "");
  expect(await acompanhamento.procurarPaciente()).toEqual({
    id,
    nome: "Paciente Exemplo",
  });
  await atender(id, 660);
  expect((await acompanhamento.sessao())?.status).toBe("Realizada");
  await salvarRascunho(id, {
    id: "rascunho",
    registro: null,
    dados: registro.parse({ data: "2026-01-11", demanda: "Outra" }),
  });

  await apagarExemplo(id);
  expect((await pacientes()).map((p) => p.nome)).toEqual([
    "Cadastrado depois",
    "Pessoa Real",
  ]);
  for (const tabela of ["sessoes", "registros_sessao", "lancamentos"])
    expect(await total(tabela)).toBe(1);
  expect(await total("rascunhos_registro")).toBe(0);
});
