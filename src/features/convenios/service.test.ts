import { expect, it } from "vitest";
import { bancoTeste } from "@/shared/db/teste";
import { consultar, executarTransacao } from "@/shared/db";
import {
  calcularConvenio,
  listarConvenios,
  salvarConvenio,
  sessoesDoConvenio,
} from "./service";

bancoTeste();

it("cadastra, edita, desativa e impede nomes repetidos", async () => {
  await salvarConvenio({
    nome: "Bradesco Saúde",
    valor_sessao: "13,00",
    duracao_sessao: "30",
    prazo_dias: "30",
  });
  expect(await listarConvenios()).toMatchObject([
    {
      id: 1,
      nome: "Bradesco Saúde",
      valor_sessao: 1300,
      duracao_sessao: 30,
      prazo_dias: 30,
      ativo: 1,
    },
  ]);
  await expect(
    salvarConvenio({
      nome: "bradesco saúde",
      valor_sessao: "13,00",
      duracao_sessao: 30,
      prazo_dias: 30,
    }),
  ).rejects.toThrow("Já existe um convênio");
  for (const dados of [
    { nome: " " },
    { valor_sessao: "0,00" },
    { duracao_sessao: 0 },
    { prazo_dias: -1 },
  ])
    await expect(
      salvarConvenio({
        nome: "Outro",
        valor_sessao: "13,00",
        duracao_sessao: 30,
        prazo_dias: 30,
        ...dados,
      }),
    ).rejects.toThrow();
  await executarTransacao([
    {
      sql: "INSERT INTO pacientes(nome,tipo,convenio_id,convenio_nome) VALUES('Ana','Convênio',1,'Bradesco Saúde')",
      params: [],
    },
  ]);
  await salvarConvenio(
    {
      nome: "Bradesco",
      valor_sessao: "15,00",
      duracao_sessao: 30,
      prazo_dias: 45,
      ativo: 0,
    },
    1,
  );
  expect((await listarConvenios())[0]).toMatchObject({
    id: 1,
    nome: "Bradesco",
    valor_sessao: 1500,
    prazo_dias: 45,
    ativo: 0,
  });
  const [paciente] = await consultar<{ convenio_nome: string }>(
    "SELECT convenio_nome FROM pacientes",
  );
  expect(paciente.convenio_nome).toBe("Bradesco");
});

it("calcula sessões arredondando para cima e o valor total", () => {
  const convenio = { valor_sessao: 1300, duracao_sessao: 30 };
  expect(calcularConvenio(convenio, 30)).toEqual({
    sessoes: 1,
    valor: 1300,
  });
  expect(calcularConvenio(convenio, 31)).toEqual({
    sessoes: 2,
    valor: 2600,
  });
  expect(calcularConvenio(convenio, 50)).toEqual({
    sessoes: 2,
    valor: 2600,
  });
  expect(calcularConvenio(convenio, 60)).toEqual({
    sessoes: 2,
    valor: 2600,
  });
  expect(calcularConvenio(convenio, 90)).toEqual({
    sessoes: 3,
    valor: 3900,
  });
  expect(sessoesDoConvenio(0, 30)).toBe(1);
});

it("aceita convênio sem prazo definido", async () => {
  await salvarConvenio({
    nome: "Sem prazo",
    valor_sessao: "20,00",
    duracao_sessao: 30,
    prazo_dias: "",
  });
  expect((await listarConvenios())[0].prazo_dias).toBeNull();
});
