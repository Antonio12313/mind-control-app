import { z } from "zod";
import { Aviso, identificador } from "../pacientes/schema";
import { local } from "@/shared/datas";
import {
  anamnese,
  registro,
  historico,
  rotulos,
  type Anamnese,
} from "./schema";
import * as repo from "./repository";
const sessao = z.object({
  id: identificador,
  data: z.iso.date(),
  inicio: z.int(),
  status: z.enum(["Agendada", "Realizada", "Cancelada", "Falta"]),
});
export async function carregar(id: number) {
  const dados = await repo.carregar(identificador.parse(id));
  return {
    anamnese: dados.anamnese
      ? anamnese.parse({ ...dados.anamnese, familia: dados.familia })
      : null,
    atualizacao: dados.anamnese
      ? z.string().parse(dados.anamnese.atualizado_em).slice(0, 10)
      : null,
    registros: historico.array().parse(dados.registros),
    sessoes: sessao.array().parse(dados.sessoes),
  };
}
export type Prontuario = Awaited<ReturnType<typeof carregar>>;
export function salvarAnamnese(id: number, dados: unknown) {
  const a = anamnese.parse(dados);
  if (!a.rascunho && a.familia.some((f) => !f.nome.trim()))
    throw new Aviso(
      "Em Família, preencha o nome de cada membro ou remova a linha vazia.",
    );
  return repo.gravarAnamnese(identificador.parse(id), a);
}
export function novoRegistro(s?: { data: string; id: number }) {
  return {
    demanda: "",
    anotacoes: "",
    data: s?.data ?? local(),
    sessao: s?.id ?? null,
    chegou: null,
    humor: null,
    saiu: null,
  };
}
export async function salvarRegistro(
  paciente: number,
  dados: unknown,
  id?: number,
) {
  const r = registro.parse(dados);
  identificador.parse(paciente);
  identificador.optional().parse(id);
  if (r.sessao) {
    const vinculo = (await repo.validarVinculo(paciente, r.sessao, id)) as {
      id: number;
      data: string;
    }[];
    if (!vinculo.length)
      throw new Aviso(
        "Escolha uma sessão deste paciente que ainda não tenha registro.",
      );
    if (vinculo[0].data !== r.data)
      throw new Aviso(
        "A data do registro deve ser a data da sessão vinculada.",
      );
  }
  await repo.gravarRegistro(paciente, r, id);
}
export function excluirRegistro(paciente: number, id: number) {
  return repo.apagar(identificador.parse(paciente), identificador.parse(id));
}
export function desfazer(paciente: number, dados: unknown) {
  return repo.restaurar(identificador.parse(paciente), historico.parse(dados));
}
export function resumo(a: Anamnese) {
  const campos = (Object.keys(rotulos) as (keyof typeof rotulos)[]).map((k) => {
    const valor = a[k];
    return [
      rotulos[k],
      valor === null
        ? "Não avaliado"
        : valor === 1
          ? "Sim"
          : valor === 0
            ? "Não"
            : valor || "Não informado",
    ];
  });
  return [
    ...campos,
    ...a.familia.map((f, i) => [
      "Familiar " + (i + 1),
      [
        f.nome || "Nome pendente",
        f.idade !== null ? f.idade + " anos" : "",
        f.parentesco,
        f.ocupacao,
        f.faz_atendimento
          ? "Faz atendimento psicológico"
          : "Não faz atendimento psicológico",
      ]
        .filter(Boolean)
        .join(" · "),
    ]),
  ];
}
