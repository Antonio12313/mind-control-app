import { local } from "@/shared/datas";
import { z } from "zod";
import { novoId } from "@/shared/id";
import { bit, contato, identificador } from "../pacientes/schema";

export const opcoes = {
  escolaridade: [
    "",
    "Fundamental incompleto",
    "Fundamental completo",
    "Médio incompleto",
    "Médio completo",
    "Superior incompleto",
    "Superior completo",
    "Pós-graduação",
  ],
  estado_civil: [
    "",
    "Solteiro(a)",
    "Casado(a)/União estável",
    "Divorciado(a)",
    "Viúvo(a)",
    "Outro",
  ],
  cor: [
    "",
    "Branca",
    "Preta",
    "Parda",
    "Amarela",
    "Indígena",
    "Prefere não informar",
  ],
} as const;
export const rotulos = {
  genero: "Gênero",
  ocupacao: "Profissão ou ocupação",
  escolaridade: "Escolaridade",
  estado_civil: "Estado civil",
  cor: "Raça ou cor",
  queixa: "Queixa principal",
  desde: "Desde quando",
  situacoes: "Situações em que percebe",
  rede: "Rede de apoio",
  acompanhamento: "Acompanhamento anterior",
  duracao_anterior: "Por quanto tempo",
  expectativas: "Expectativas da psicoterapia",
  objetivos: "Objetivos de vida",
  medicacao: "Tratamento e medicação em uso",
  substancias: "Uso de álcool ou drogas",
  choro: "Choro frequente",
  tristeza: "Tristeza ou solidão",
  pensamento: "Pensamento organizado",
  linguagem: "Linguagem coerente",
  risco: "Risco de suicídio",
  observacoes: "Observações clínicas",
};
const curto = z.string().max(255).default(""),
  longo = z.string().max(5000).default(""),
  avaliacao = bit.nullable().default(null);
const texto = (max: number) =>
  z
    .string()
    .max(max)
    .nullable()
    .default("")
    .transform((v) => v ?? "");
export const familiar = z.object({
  id: z.string().min(1).default(novoId),
  nome: curto,
  idade: z
    .int()
    .min(0)
    .max(120, "A idade deve ser de até 120 anos.")
    .nullable()
    .default(null),
  parentesco: curto,
  ocupacao: curto,
  faz_atendimento: bit.default(0),
  telefone: texto(20),
  cpf: texto(14),
});
export const familiarCompleto = z.object({
  familia: z.object(contato).array(),
});
export const anamnese = z.object({
  genero: curto,
  ocupacao: curto,
  escolaridade: z.enum(opcoes.escolaridade).default(""),
  estado_civil: z.enum(opcoes.estado_civil).default(""),
  cor: z.enum(opcoes.cor).default(""),
  queixa: longo,
  desde: curto,
  situacoes: longo,
  rede: longo,
  acompanhamento: bit.default(0),
  duracao_anterior: curto,
  expectativas: longo,
  objetivos: longo,
  medicacao: longo,
  substancias: longo,
  choro: avaliacao,
  tristeza: avaliacao,
  pensamento: avaliacao,
  linguagem: avaliacao,
  risco: avaliacao,
  observacoes: longo,
  familia: familiar.array().default([]),
  rascunho: bit.default(1),
});
export type Anamnese = z.infer<typeof anamnese>;
export const niveisRisco = [
  "Sem risco identificado",
  "Baixo",
  "Moderado",
  "Alto",
] as const;
const textoRisco = z
  .string()
  .trim()
  .max(5000, "Diminua o tamanho do texto.")
  .default("");
const camposRisco = z.object({
  data: z.iso.date("Informe uma data válida."),
  nivel: z.enum(niveisRisco, "Escolha o nível de risco."),
  observado: textoRisco,
  conduta: textoRisco,
});
export const avaliacaoRisco = camposRisco
  .refine((v) => v.data <= local(), {
    message: "A data não pode ser futura.",
    path: ["data"],
  })
  .refine((v) => v.nivel === niveisRisco[0] || v.conduta, {
    message: "Descreva a conduta tomada.",
    path: ["conduta"],
  });
export const avaliacaoSalva = camposRisco.extend({
  id: identificador,
  editado_em: z.string().nullable(),
});
export type AvaliacaoRisco = z.infer<typeof avaliacaoSalva>;
export const humores = [
  "Ótimo",
  "Bem",
  "Neutro",
  "Ansioso",
  "Triste",
  "Irritado",
  "Cansado",
  "Agitado",
  "Outro",
] as const;
const humor = z.enum(humores).nullable().default(null);
export const registro = z.object({
  data: z.iso.date("Informe uma data válida."),
  demanda: z.string().trim().min(1, "Informe a demanda da sessão.").max(255),
  anotacoes: z.string().max(20000).default(""),
  retomar: z.string().max(1000).default(""),
  chegou: humor,
  humor,
  saiu: humor,
  sessao: identificador.nullable().default(null),
});
export type Registro = z.infer<typeof registro>;
export const historico = registro.extend({
  id: identificador,
  editado_em: z.string().nullable(),
  criado_em: z.string(),
  atualizado_em: z.string(),
});
const dadosRascunho = registro.extend({
  data: z.string(),
  demanda: z.string().max(255),
});
export type DadosRegistro = z.infer<typeof dadosRascunho>;
export const rascunho = z.object({
  id: z.string().min(1),
  registro: identificador.nullable(),
  dados: dadosRascunho,
});
export type Rascunho = z.infer<typeof rascunho>;
export type Historico = z.infer<typeof historico>;
