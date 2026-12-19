import { z } from "zod";
import { centavos } from "@/shared/format";
import { identificador } from "../pacientes/schema";

export const convenioSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(1, "Informe o nome do convênio.")
    .max(255, "Diminua o tamanho do texto."),
  valor_sessao: z
    .number()
    .int()
    .min(1, "Informe um valor maior que zero.")
    .max(9999999, "Valor máximo de R$ 99.999,99."),
  duracao_sessao: z.coerce
    .number()
    .int()
    .min(1, "Use pelo menos 1 minuto.")
    .max(480, "Use no máximo 480 minutos."),
  prazo_dias: z.preprocess(
    (v) => (v === "" || v == null ? null : Number(v)),
    z
      .number()
      .int()
      .min(0, "O prazo não pode ser negativo.")
      .max(3650, "Use no máximo 3650 dias.")
      .nullable(),
  ),
  ativo: z.coerce.number().int().min(0).max(1).default(1),
});

export const entrada = convenioSchema.extend({
  valor_sessao: z
    .union([centavos, z.number().int()])
    .pipe(convenioSchema.shape.valor_sessao),
});

export const convenio = convenioSchema.extend({ id: identificador });
export type Convenio = z.infer<typeof convenio>;
export type DadosConvenio = z.output<typeof entrada>;
