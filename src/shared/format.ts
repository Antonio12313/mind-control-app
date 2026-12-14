export const reais = (valor: number) =>
  (valor < 0 ? "− " : "") +
  "R$ " +
  Math.floor(Math.abs(valor) / 100).toLocaleString("pt-BR") +
  "," +
  String(Math.abs(valor) % 100).padStart(2, "0");
export const iniciais = (nome: string) =>
  nome
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0])
    .join("");
import { z } from "zod";
export const centavos = z
  .string()
  .trim()
  .regex(
    /^(?:\d{1,7}|\d{1,3}(?:\.\d{3}){1,2})(?:[,.]\d{1,2})?$/,
    "Informe um valor em reais.",
  )
  .transform((s) => {
    const normal = s.replace(/\.(?=\d{3}(?:\D|$))/g, "");
    const [inteiro, fracao = ""] = normal.split(/[,.]/);
    return Number(inteiro) * 100 + Number(fracao.padEnd(2, "0"));
  })
  .pipe(z.int().max(999999999));
