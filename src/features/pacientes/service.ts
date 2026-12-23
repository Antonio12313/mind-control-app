import { z } from "zod";
import {
  Aviso,
  entrada,
  identificador,
  paciente,
  pessoaEntrada,
  pessoas,
  semResponsavel,
  type Paciente,
} from "./schema";
import * as repo from "./repository";
export async function pacientes(id?: number) {
  return paciente
    .array()
    .parse(await repo.carregarPacientes(identificador.optional().parse(id)))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}
const simplificar = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function filtrar(
  lista: Paciente[],
  termo: string,
  tipo: string,
  situacao: string,
  arquivados: boolean,
) {
  const texto = simplificar(termo.trim()),
    numero = /^[\d.\s-]+$/.test(texto) ? texto.replace(/\D/g, "") : "";
  return lista.filter(
    (p) =>
      Boolean(p.arquivado_em) === arquivados &&
      (!tipo || p.tipo === tipo) &&
      (!situacao ||
        (situacao === "Preenchida" ? p.rascunho === 0 : p.rascunho !== 0)) &&
      (simplificar(p.nome + " " + (p.nome_social ?? "")).includes(texto) ||
        !!(numero && p.cpf?.includes(numero))),
  );
}
export async function listarPessoas(id: number) {
  return pessoas.parse(await repo.carregarPessoas(identificador.parse(id)));
}
export const validarPessoa = (dados: unknown) => pessoaEntrada.parse(dados);
export async function salvarPessoa(id: number, dados: unknown) {
  await repo.gravarPessoa(identificador.parse(id), validarPessoa(dados));
}
export function salvarSemResponsavel(id: number, texto: unknown) {
  return repo.gravarSemResponsavel(
    identificador.parse(id),
    semResponsavel.parse(texto),
  );
}
export function removerPessoa(id: number, pessoa: string) {
  return repo.removerPessoa(identificador.parse(id), pessoa);
}
export async function salvarPaciente(
  dados: unknown,
  id?: number,
  pessoa?: unknown,
  motivo?: unknown,
) {
  identificador.optional().parse(id);
  const p = entrada.parse(dados);
  const vinculada = pessoa ? validarPessoa(pessoa) : undefined;
  if (p.tipo === "Convênio") {
    if (!p.convenio_id) throw new Aviso("Escolha um convênio.");
    const convenio = await repo.convenio(p.convenio_id);
    if (!convenio)
      throw new Aviso(
        "Convênio indisponível. Atualize a página e tente novamente.",
      );
    p.convenio_nome = convenio.nome;
    p.valor_sessao = null;
  } else {
    p.convenio_id = null;
    p.convenio_nome = null;
  }
  if (p.cpf && (await repo.buscarCpf(p.cpf, id)).length)
    throw new Aviso(
      "Este CPF já está cadastrado. Confira também os arquivados.",
    );
  await repo.gravar(p, id, vinculada, semResponsavel.parse(motivo));
}
// Creates a patient with only name and phone, to be completed later in the record.
export async function cadastrarRapido(nome: string, telefone: string) {
  await salvarPaciente({ nome, telefone });
  return repo.ultimoCadastro();
}
export async function nomeRepetido(nome: string) {
  const alvo = simplificar(nome.trim());
  return (await pacientes()).some((p) =>
    [p.nome, p.nome_social].some((n) => n && simplificar(n.trim()) === alvo),
  );
}
export function arquivar(id: number, estado: boolean) {
  return repo.definirArquivo(
    identificador.parse(id),
    z.boolean().parse(estado),
  );
}
export async function excluirPaciente(id: number) {
  if ((await repo.historico(identificador.parse(id))).length)
    throw new Aviso(
      "Este cadastro tem histórico. Arquive para preservar os dados.",
    );
  await repo.apagar(id);
}
export async function pagamentos(id: number) {
  return z
    .array(
      z.object({
        descricao: z.string(),
        valor: z.number().int(),
        status: z.string(),
        competencia: z.iso.date(),
      }),
    )
    .parse(await repo.cobrancas(identificador.parse(id)));
}
