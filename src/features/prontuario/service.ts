import { z } from "zod";
import { Aviso, identificador, pessoas } from "../pacientes/schema";
import { dataBr, dia, local } from "@/shared/datas";
import {
  anamnese,
  avaliacaoRisco,
  avaliacaoSalva,
  familiar,
  familiarCompleto,
  rascunho,
  registro,
  historico,
  rotulos,
  type Anamnese,
  type Historico,
  type Rascunho,
} from "./schema";
import * as repo from "./repository";
const sessao = z.object({
  id: identificador,
  data: z.iso.date(),
  inicio: z.int(),
  duracao: z.int(),
  observacoes: z.string(),
  status: z.enum(["Agendada", "Realizada", "Cancelada", "Falta"]),
});
export async function carregar(id: number) {
  const dados = await repo.carregar(identificador.parse(id));
  const vinculadas = pessoas.parse(dados.pessoas);
  const familia = familiar.array().parse(vinculadas.filter((p) => p.familiar));
  const sessoes = sessao.array().parse(dados.sessoes);
  const rascunhos = dados.rascunhos.map((r) => {
    const lido = rascunho.parse({ ...r, dados: JSON.parse(String(r.dados)) });
    // The session may have been removed or moved to another patient meanwhile.
    if (!sessoes.some((s) => s.id === lido.dados.sessao))
      lido.dados.sessao = null;
    return lido;
  });
  return {
    familia,
    pessoas: vinculadas,
    rascunhos,
    anamnese: dados.anamnese
      ? anamnese.parse({ ...dados.anamnese, familia })
      : null,
    atualizacao: dados.anamnese
      ? z.string().parse(dados.anamnese.atualizado_em).slice(0, 10)
      : null,
    registros: historico.array().parse(dados.registros),
    sessoes,
    avaliacoes: avaliacaoSalva.array().parse(dados.avaliacoes),
  };
}
export type Prontuario = Awaited<ReturnType<typeof carregar>>;
// While typing, a finished anamnesis stays finished and is only checked on closing.
export function salvarAnamnese(id: number, dados: unknown, digitando = false) {
  const a = anamnese.parse(dados);
  if (!a.rascunho && !digitando) {
    if (a.familia.some((f) => !f.nome.trim()))
      throw new Aviso(
        "Em Família, preencha o nome de cada membro ou remova a linha vazia.",
      );
    familiarCompleto.parse(a);
  }
  return repo.gravarAnamnese(identificador.parse(id), a);
}
export async function salvarAvaliacao(
  paciente: number,
  dados: unknown,
  id?: number,
) {
  await repo.gravarAvaliacao(
    identificador.parse(paciente),
    avaliacaoRisco.parse(dados),
    identificador.optional().parse(id),
  );
}
export function excluirAvaliacao(paciente: number, id: number) {
  return repo.apagarAvaliacao(
    identificador.parse(paciente),
    identificador.parse(id),
  );
}
export function novoRegistro(s?: { data: string; id: number }) {
  return {
    demanda: "",
    anotacoes: "",
    retomar: "",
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
  idRascunho?: string,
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
  await repo.gravarRegistro(paciente, r, id, idRascunho);
}
export async function salvarRascunho(paciente: number, dados: unknown) {
  await repo.gravarRascunho(
    identificador.parse(paciente),
    rascunho.parse(dados),
  );
}
export function descartarRascunho(paciente: number, id: string) {
  return repo.apagarRascunho(identificador.parse(paciente), id);
}
type SessaoFicha = Prontuario["sessoes"][number];
const comecou = (s: SessaoFicha, hoje: string, agora: number) =>
  s.data < hoje || (s.data === hoje && s.inicio <= agora);
export function sessoesParaRegistro(
  dados: Prontuario,
  hoje: string,
  atual: number | null = null,
  proprio?: { registro?: number; rascunho?: string },
) {
  return dados.sessoes.filter(
    (s) =>
      s.id === atual ||
      ((s.status === "Realizada" ||
        (s.status === "Agendada" && s.data <= hoje)) &&
        !dados.registros.some(
          (r) => r.sessao === s.id && r.id !== proprio?.registro,
        ) &&
        !dados.rascunhos.some(
          (r) => r.dados.sessao === s.id && r.id !== proprio?.rascunho,
        )),
  );
}
// Suggests the session being recorded: today's, or a recent one without a record.
export function sessaoSugerida(dados: Prontuario, hoje: string) {
  return sessoesParaRegistro(dados, hoje).find((s) => s.data >= dia(hoje, -7))
    ?.id;
}
export function acompanhamento(dados: Prontuario, hoje: string, agora: number) {
  const { sessoes, registros } = dados;
  const contar = (status: SessaoFicha["status"]) =>
    sessoes.filter((s) => s.status === status).length;
  return {
    proxima: sessoes
      .filter(
        (s) =>
          s.status === "Agendada" &&
          (s.data > hoje || (s.data === hoje && s.inicio + s.duracao > agora)),
      )
      .pop(),
    ultima: sessoes.find((s) => s.status === "Realizada"),
    realizadas: contar("Realizada"),
    faltas: contar("Falta"),
    retomar: registros[0]?.retomar.trim() ?? "",
  };
}
export type Evento = {
  chave: string;
  data: string;
  registro?: Historico;
  sessao?: SessaoFicha;
  edicao?: Rascunho;
};
const simplificar = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function linhaDoTempo(
  dados: Prontuario,
  hoje: string,
  agora: number,
  termo = "",
): Evento[] {
  const busca = simplificar(termo.trim());
  const eventos: Evento[] = [
    ...dados.registros.map((r) => ({
      chave: "r" + r.id,
      data: r.data,
      registro: r,
      sessao: dados.sessoes.find((s) => s.id === r.sessao),
      edicao: dados.rascunhos.find((v) => v.registro === r.id),
    })),
    ...dados.sessoes
      .filter(
        (s) =>
          (s.status !== "Agendada" || comecou(s, hoje, agora)) &&
          !dados.registros.some((r) => r.sessao === s.id) &&
          !dados.rascunhos.some((r) => r.dados.sessao === s.id),
      )
      .map((s) => ({ chave: "s" + s.id, data: s.data, sessao: s })),
  ];
  return eventos
    .filter(({ data, registro: r, sessao: s }) =>
      simplificar(
        [
          dataBr(data),
          r?.demanda,
          r?.anotacoes,
          r?.retomar,
          s?.observacoes,
          s?.status,
        ].join(" "),
      ).includes(busca),
    )
    .sort(
      (a, b) =>
        b.data.localeCompare(a.data) ||
        (b.sessao?.inicio ?? 0) - (a.sessao?.inicio ?? 0),
    );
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
