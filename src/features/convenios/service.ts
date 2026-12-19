import { identificador, Aviso } from "../pacientes/schema";
import * as repo from "./repository";
import { convenio, entrada, type Convenio } from "./schema";

export async function listarConvenios() {
  return convenio.array().parse(await repo.listar());
}

export async function salvarConvenio(dados: unknown, id?: number) {
  identificador.optional().parse(id);
  const c = entrada.parse(dados);
  if ((await repo.buscarNome(c.nome, id)).length)
    throw new Aviso("Já existe um convênio com este nome.");
  await repo.gravar(c, id);
}

export type ConvenioParaCalculo = Pick<
  Convenio,
  "valor_sessao" | "duracao_sessao"
>;

export function sessoesDoConvenio(duracaoMin: number, duracaoSessao: number) {
  if (!Number.isFinite(duracaoMin) || duracaoMin <= 0) return 1;
  return Math.max(1, Math.ceil(duracaoMin / Math.max(1, duracaoSessao)));
}

export function calcularConvenio(
  convenio: ConvenioParaCalculo,
  duracaoMin: number,
) {
  const sessoes = sessoesDoConvenio(duracaoMin, convenio.duracao_sessao);
  return { sessoes, valor: sessoes * convenio.valor_sessao };
}

export type PacienteComConvenio = {
  tipo?: string | null;
  convenio_id?: number | null;
  convenio_nome?: string | null;
  convenio_valor_sessao?: number | null;
  convenio_duracao_sessao?: number | null;
  convenio_prazo_dias?: number | null;
};

export type ConvenioDoPaciente = ConvenioParaCalculo & {
  id: number;
  nome: string;
  prazo_dias: number | null;
};

export function convenioDoPaciente(
  paciente?: PacienteComConvenio | null,
): ConvenioDoPaciente | null {
  if (
    !paciente ||
    paciente.tipo !== "Convênio" ||
    !paciente.convenio_id ||
    paciente.convenio_valor_sessao == null ||
    paciente.convenio_duracao_sessao == null
  )
    return null;
  return {
    id: paciente.convenio_id,
    nome: paciente.convenio_nome ?? "Convênio",
    valor_sessao: paciente.convenio_valor_sessao,
    duracao_sessao: paciente.convenio_duracao_sessao,
    prazo_dias: paciente.convenio_prazo_dias ?? null,
  };
}
