import { z } from "zod";
export const dois = (n: number) => String(n).padStart(2, "0");
export const local = (d = new Date()) =>
  [d.getFullYear(), dois(d.getMonth() + 1), dois(d.getDate())].join("-");
export const dataBr = (iso: string) => iso.split("-").reverse().join("/");
export const dataIso = z
  .string()
  .regex(/^\d{2}\/\d{2}\/\d{4}$/)
  .transform((v) => v.split("/").reverse().join("-"))
  .pipe(z.iso.date());
export const dia = (iso: string, n = 0) => {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + n);
  return local(d);
};
export function mes(iso: string, delta = 0) {
  const d = new Date(iso.slice(0, 7) + "-01T12:00:00");
  d.setMonth(d.getMonth() + delta);
  return local(d).slice(0, 7);
}
export function titulo(iso: string, formato: Intl.DateTimeFormatOptions) {
  const texto = new Date(iso + "T12:00:00").toLocaleDateString(
    "pt-BR",
    formato,
  );
  return texto[0].toUpperCase() + texto.slice(1);
}
export const hora = (minutos: number) =>
  dois(Math.floor(minutos / 60)) + ":" + dois(minutos % 60);
export const menorDeIdade = (nascimento: string | null, hoje: string) =>
  !!nascimento && parseInt(idade(nascimento, hoje)) < 18;
export function idade(nascimento: string | null, hoje: string) {
  if (!nascimento) return "Idade não informada";
  return (
    Number(hoje.slice(0, 4)) -
    Number(nascimento.slice(0, 4)) -
    Number(hoje.slice(5) < nascimento.slice(5)) +
    " anos"
  );
}
