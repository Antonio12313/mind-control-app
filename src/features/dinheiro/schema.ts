import { z } from "zod";
import { centavos } from "@/shared/format";
export const formas = [
  "Dinheiro",
  "Pix",
  "Cartão",
  "Transferência",
  "Boleto",
  "Outro",
] as const;
export const origens = ["Pessoa física", "CNPJ"] as const;
export const escopos = ["Consultório", "Pessoal", "Tudo"] as const;
export const natureza = z.enum(["Receita", "Despesa"]);
export const status = z.enum(["Pendente", "Pago", "Cancelado"]);
export const id = z.coerce.number().int().positive();
const dia = z.coerce.number().int().min(1).max(31);
const valor = centavos.refine(
  (v) => v > 0 && v <= 999999999,
  "Informe um valor positivo de até R$ 9.999.999,99.",
);
const nome = z.string().trim().min(1).max(255);
const opcional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), schema.nullable());
export const periodo = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const conta = z.object({
  nome,
  tipo: z.enum(["CNPJ", "Pessoal", "Dinheiro"]),
  saldo_inicial: z
    .string()
    .trim()
    .transform((s) => ({
      fator: s.startsWith("-") ? -1 : 1,
      quantia: s.replace(/^-/, ""),
    }))
    .pipe(z.object({ fator: z.number(), quantia: centavos }))
    .transform((v) => v.fator * v.quantia)
    .refine((n) => Math.abs(n) <= 999999999),
  data_saldo: z.iso.date(),
});
export const categoria = z.object({
  nome,
  natureza,
  escopo: z.enum(["Consultório", "Pessoal"]),
  ativa: z.coerce.number().int().min(0).max(1),
});
export const pessoa = z.object({ nome });
export const cartao = z.object({
  nome,
  dia_fechamento: dia,
  dia_vencimento: dia,
  conta: id,
});
export const compra = z
  .object({
    cartao: id,
    pessoa: opcional(id),
    descricao: nome,
    valor_total: valor,
    numero_parcelas: id.max(1200),
    primeira_parcela: id,
    data: z.iso.date(),
    categoria: id,
  })
  .refine((c) => c.primeira_parcela <= c.numero_parcelas, {
    message: "A parcela atual não pode exceder o total de parcelas.",
    path: ["primeira_parcela"],
  })
  .refine((c) => c.numero_parcelas <= c.valor_total, {
    message: "Cada parcela precisa valer pelo menos um centavo.",
    path: ["numero_parcelas"],
  });
export const transferencia = z
  .object({ valor, conta_origem: id, conta_destino: id, data: z.iso.date() })
  .refine((t) => t.conta_destino !== t.conta_origem, {
    message: "Escolha contas diferentes.",
    path: ["conta_destino"],
  });
export const fixa = z.object({
  descricao: nome,
  valor,
  categoria: id,
  conta: id,
  dia,
  inicio: periodo,
});
export const pagamento = z.object({
  conta: id,
  pago_em: z.iso.date(),
  forma: z.enum(formas),
  recebido_como: z.enum(origens),
});
export const baixa = z.object({ conta: id, data: z.iso.date() });
export const lancamento = z
  .object({
    descricao: nome,
    valor,
    natureza,
    categoria: id,
    status,
    conta: opcional(id),
    competencia: z.iso.date(),
    vencimento: opcional(z.iso.date()),
    pago_em: opcional(z.iso.date()),
    forma: opcional(z.enum(formas)),
    paciente: opcional(id),
    recebido_como: opcional(z.enum(origens)),
    observacoes: opcional(z.string().trim().max(2000)),
  })
  .refine((l) => l.status !== "Pago" || (l.conta && l.pago_em), {
    message: "Para marcar como pago, escolha uma conta e a data do pagamento.",
    path: ["conta"],
  })
  .refine(
    (l) =>
      l.status !== "Pago" ||
      l.natureza !== "Receita" ||
      !l.paciente ||
      (l.recebido_como && l.forma),
    {
      message:
        "Escolha a forma e confirme se recebeu como pessoa física ou CNPJ.",
      path: ["forma"],
    },
  )
  .transform((l) => ({
    ...l,
    pago_em: l.status === "Pago" ? l.pago_em : null,
    recebido_como:
      l.status === "Pago" && l.natureza === "Receita" && l.paciente
        ? l.recebido_como
        : null,
  }));
export type Escopo = (typeof escopos)[number];
export type Conta = z.output<typeof conta> & { id: number };
export type Categoria = z.output<typeof categoria> & { id: number };
export type Pessoa = z.output<typeof pessoa> & { id: number };
export type Cartao = z.output<typeof cartao> & { id: number };
export type Compra = z.output<typeof compra>;
export type Fixa = z.output<typeof fixa> & { id: number; ativa: number };
export type Transferencia = z.output<typeof transferencia> & { id: number };
export type Paciente = {
  id: number;
  nome: string;
  cpf: string | null;
  responsavel_nome: string | null;
  responsavel_cpf: string | null;
  arquivado_em: string | null;
};
export type Lancamento = z.output<typeof lancamento> & {
  id: number;
  sessao: number | null;
  recorrencia: number | null;
  documento_emitido: number;
  convenio_id: number | null;
  convenio_nome: string | null;
};
export type Parcela = {
  id: number;
  numero: number;
  mes_fatura: string;
  valor: number;
  reembolsada_em: string | null;
  conta: number | null;
  cartao: number;
  pessoa: number | null;
  categoria: number;
  descricao: string;
  numero_parcelas: number;
  paga_em: string | null;
  conta_fatura: number | null;
};
export type Dados = {
  contas: Conta[];
  categorias: Categoria[];
  pacientes: Paciente[];
  lancamentos: Lancamento[];
  cartoes: Cartao[];
  pessoas: Pessoa[];
  parcelas: Parcela[];
  transferencias: Transferencia[];
  fixas: Fixa[];
};
export const filtros = z.object({
  natureza: natureza.optional(),
  status: status.optional(),
  categoria: id.optional(),
  paciente: id.optional(),
  forma: z.enum(formas).optional(),
  convenio: z.enum(["sim", "nao"]).optional(),
});
export type Filtros = z.output<typeof filtros>;
