import { z } from "zod";
import { local } from "@/shared/datas";
import { centavos } from "@/shared/format";

export const identificador = z.number().int().positive();
export const bit = z.union([z.literal(0), z.literal(1)]);
const opcional = (max = 255) =>
  z
    .string()
    .trim()
    .max(max, "Diminua o tamanho do texto.")
    .nullish()
    .transform((v) => v || null);

function valido(cpf: string) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  return [9, 10].every((i) => {
    const soma = Array.from(cpf.slice(0, i)).reduce(
      (total, d, k) => total + Number(d) * (i + 1 - k),
      0,
    );
    return ((soma * 10) % 11) % 10 === Number(cpf[i]);
  });
}
export const cpf = opcional(20)
  .transform((v) => (v === null ? null : v.replace(/[.\s-]/g, "")))
  .refine((v) => v === null || valido(v), "Confira os 11 dígitos do CPF.");

const telefone = opcional(20).refine(
  (v) => v === null || [10, 11].includes(v.replace(/\D/g, "").length),
  "Informe telefone com DDD.",
);

const convenioId = z.preprocess(
  (v) => (v === "" || v == null ? null : Number(v)),
  z.number().int().positive().nullable(),
);

export const semResponsavel = opcional(1000);
const cadastro = z.object({
  nome: z.string().trim().min(1, "Informe o nome.").max(255),
  nome_social: opcional(),
  cpf,
  nascimento: opcional().refine(
    (v) => !v || (z.iso.date().safeParse(v).success && v < local()),
    "Informe uma data de nascimento anterior a hoje.",
  ),
  telefone,
  email: opcional().refine(
    (v) => !v || z.email().safeParse(v).success,
    "Confira o endereço de e-mail.",
  ),
  endereco: opcional(),
  observacoes: opcional(2000),
  tipo: z.enum(["Particular", "Convênio"]).default("Particular"),
  convenio_id: convenioId,
  convenio_nome: opcional(),
  valor_sessao: z
    .number()
    .int()
    .min(0)
    .max(9999999, "Valor máximo de R$ 99.999,99.")
    .nullable()
    .default(null),
});
export const entrada = cadastro
  .extend({
    valor_sessao: z
      .union([z.literal("").transform(() => null), centavos])
      .optional()
      .pipe(cadastro.shape.valor_sessao),
  })
  .refine((p) => p.tipo === "Particular" || p.convenio_id !== null, {
    message: "Escolha um convênio.",
    path: ["convenio_id"],
  });
export const paciente = cadastro.extend({
  sem_responsavel: semResponsavel,
  id: identificador,
  arquivado_em: z.string().nullable(),
  risco: bit.nullable(),
  nivel_risco: z.string().nullable(),
  rascunho: bit.nullable(),
  proxima: z.string().nullable(),
  pendencias: z.number().int(),
});
export const papeis = {
  responsavel_legal: "Responsável legal",
  responsavel_pagamento: "Responsável pelo pagamento",
  emergencia: "Contato de emergência",
} as const;
export type Papel = keyof typeof papeis;
export const nomesPapeis = Object.keys(papeis) as Papel[];
const pessoaLida = z.object({
  id: z.string().min(1),
  nome: z.string(),
  parentesco: z.string().trim().max(255).default(""),
  telefone: z.string().nullable().default(null),
  cpf: z.string().nullable().default(null),
  idade: z.int().min(0).max(120).nullable().default(null),
  ocupacao: z.string().max(255).default(""),
  faz_atendimento: bit.default(0),
  familiar: bit.default(0),
  responsavel_legal: bit.default(0),
  responsavel_pagamento: bit.default(0),
  emergencia: bit.default(0),
});
export const pessoas = pessoaLida.array();
export type Pessoa = z.infer<typeof pessoaLida>;
export const contato = { cpf, telefone };
export const pessoaEntrada = pessoaLida
  .extend({
    nome: z.string().trim().min(1, "Informe o nome.").max(255),
    ...contato,
  })
  .refine((p) => p.familiar || nomesPapeis.some((k) => p[k]), {
    message: "Marque pelo menos uma opção.",
    path: ["papeis"],
  });
export type Paciente = z.infer<typeof paciente>;
export const rotuloRisco = (p: Paciente) =>
  "Risco de suicídio" +
  (p.nivel_risco ? " · " + p.nivel_risco.toLowerCase() : "");
export const nomeDe = (p: Paciente) => p.nome_social || p.nome;

export class Aviso extends Error {}
export function mensagem(erro: unknown) {
  if (erro instanceof Aviso) return erro.message;
  if (erro instanceof z.ZodError) {
    const issue = erro.issues[0];
    return /^[A-ZÁÉ]/.test(issue.message) &&
      !issue.message.startsWith("Invalid") &&
      !issue.message.startsWith("Too ")
      ? issue.message
      : "Confira os campos informados.";
  }
  if (typeof erro === "string" && erro.trim()) return erro;
  if (erro instanceof Error && erro.message) return erro.message;
  return "Não foi possível concluir. Confira os dados e tente novamente.";
}
