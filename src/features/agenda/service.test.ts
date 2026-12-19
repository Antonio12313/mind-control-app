import { expect, it, beforeEach } from "vitest";
import { bancoTeste } from "@/shared/db/teste";
import { consultar, executarTransacao } from "@/shared/db";
import { comando, sessao } from "./repository";
import { agendar, editar, mudarStatus, concluir, listar } from "./service";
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
