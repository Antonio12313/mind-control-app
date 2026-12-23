import { expect, it, beforeEach } from "vitest";
import { bancoTeste } from "@/shared/db/teste";
import { consultar, executarTransacao } from "@/shared/db";
import { comando, sessao } from "./repository";
import {
  agendar,
  editar,
  mudarStatus,
  concluir,
  listar,
  semConclusao,
} from "./service";
bancoTeste();
const base = {
  paciente: 1,
  data: "2026-12-14",
  inicio: 480,
  duracao: 50,
  valor: null,
  observacoes: "",
};
beforeEach(() =>
  executarTransacao([
    comando(
      "INSERT INTO pacientes(nome,valor_sessao) VALUES('A',15100),('B',18000)",
    ),
  ]),
);
const receber = {
  status: "Pago",
  conta: 1,
  origem: "Pessoa física",
  forma: "Pix",
  data: "2026-12-20",
} as const;
const lancamentos = () => consultar("SELECT * FROM lancamentos");
it("permite horários contíguos e impede conflito ao reativar, editar e gerar série", async () => {
  await agendar(base);
  await agendar({ ...base, inicio: 530 });
  await mudarStatus(1, "Cancelada");
  await agendar(base);
  await expect(mudarStatus(1, "Agendada")).rejects.toThrow("horário");
  await expect(editar(2, base)).rejects.toThrow("horário");
  await expect(agendar({ ...base, data: "2026-12-07" }, 7)).rejects.toThrow(
    "horário",
  );
  expect(await listar("2026-12-01", "2027-04-01")).toHaveLength(3);
});
it("protege a virada de dia", async () => {
  await agendar({ ...base, inicio: 1430 });
  await expect(
    agendar({ ...base, data: "2026-12-15", inicio: 10 }),
  ).rejects.toThrow("horário");
});
it.each([
  [7, 12],
  [14, 6],
])("edita as próximas a cada %i dias", async (f, n) => {
  await agendar(base, f);
  await editar(
    2,
    { ...base, data: f === 7 ? "2026-12-21" : "2026-12-28", inicio: 600 },
    true,
  );
  expect(
    (await listar("2026-12-01", "2027-04-01")).filter((s) => s.inicio === 600),
  ).toHaveLength(n - 1);
});
it("congela o valor e pede confirmação de pagamento e de estorno", async () => {
  await agendar(base);
  await executarTransacao([comando("UPDATE pacientes SET valor_sessao=25000")]);
  expect((await sessao(1)).valor).toBe(15100);
  await expect(concluir(1, 0, receber)).rejects.toThrow("valor");
  await expect(concluir(1, 15100, null)).rejects.toThrow("receber");
  await concluir(1, 15100, receber);
  await expect(editar(1, { ...base, paciente: 2 })).rejects.toThrow("Estorne");
  await expect(mudarStatus(1, "Excluir")).rejects.toThrow("estorno");
  expect(await lancamentos()).toMatchObject([
    {
      status: "Pago",
      valor: 15100,
      pago_em: "2026-12-20",
      competencia: base.data,
    },
  ]);
  await mudarStatus(1, "Agendada", true);
  await concluir(1, 16000, { status: "Pendente", data: base.data });
  await editar(1, { ...base, paciente: 2, valor: 19000 });
  expect(await lancamentos()).toMatchObject([
    { status: "Pendente", valor: 19000, paciente: 2, pago_em: null },
  ]);
  await mudarStatus(1, "Excluir");
  expect(await lancamentos()).toMatchObject([
    { status: "Cancelado", sessao: null },
  ]);
});
it("permite falta sem cobrança", async () => {
  await agendar(base);
  await concluir(1, null, null, true);
  expect(await lancamentos()).toHaveLength(0);
});

it("calcula sessões e valor do convênio arredondando para cima", async () => {
  await executarTransacao([
    comando(
      "INSERT INTO convenios(id,nome,valor_sessao,duracao_sessao,prazo_dias) VALUES(10,'Bradesco',1300,30,30)",
    ),
    comando(
      "INSERT INTO pacientes(id,nome,tipo,convenio_id,convenio_nome) VALUES(10,'C','Convênio',10,'Bradesco')",
    ),
  ]);
  await agendar({ ...base, paciente: 10, duracao: 60, valor: null });
  expect((await sessao(1)).valor).toBe(2600);
  await agendar({
    ...base,
    paciente: 10,
    data: "2026-12-15",
    duracao: 50,
    valor: 99900,
  });
  expect((await sessao(2)).valor).toBe(2600);
  await agendar({
    ...base,
    paciente: 10,
    data: "2026-12-16",
    duracao: 30,
    valor: null,
  });
  expect((await sessao(3)).valor).toBe(1300);
  await concluir(1, 123, { status: "Pendente", data: "2026-12-20" });
  await concluir(2, 0, {
    status: "Pago",
    data: "2026-12-20",
    conta: 1,
    forma: "Pix",
    origem: "Pessoa física",
  });
  expect(await lancamentos()).toMatchObject([
    {
      valor: 2600,
      status: "Pendente",
      vencimento: null,
      pago_em: null,
      paciente: 10,
      convenio_id: 10,
    },
    {
      valor: 2600,
      status: "Pendente",
      vencimento: null,
      pago_em: null,
      paciente: 10,
      convenio_id: 10,
    },
  ]);
  await executarTransacao([
    comando(
      "UPDATE pacientes SET tipo='Particular', convenio_id=NULL, convenio_nome=NULL, valor_sessao=25000 WHERE id=10",
    ),
  ]);
  expect(await lancamentos()).toMatchObject([
    { paciente: 10, convenio_id: 10 },
    { paciente: 10, convenio_id: 10 },
  ]);
  await agendar({
    ...base,
    paciente: 10,
    data: "2026-12-17",
    duracao: 60,
    valor: null,
  });
  expect((await sessao(4)).valor).toBe(25000);
});

it("lista sessões de dias anteriores sem conclusão", async () => {
  await agendar(base);
  await agendar({ ...base, data: "2026-12-15" });
  expect(await semConclusao("2026-12-15")).toMatchObject([{ id: 1 }]);
  await mudarStatus(1, "Cancelada");
  expect(await semConclusao("2026-12-15")).toHaveLength(0);
});
it("move a data do registro junto com a sessão", async () => {
  await agendar(base);
  await executarTransacao([
    comando(
      "INSERT INTO registros_sessao(paciente,sessao,data,demanda) VALUES(1,1,'2026-12-14','Sono')",
    ),
  ]);
  await editar(1, { ...base, data: "2026-12-16" });
  expect(await consultar("SELECT data FROM registros_sessao")).toMatchObject([
    { data: "2026-12-16" },
  ]);
});
