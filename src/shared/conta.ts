import { z } from "zod";

export const nomeConta = z
  .string()
  .trim()
  .min(1, "Informe o nome da conta.")
  .max(120, "Diminua o tamanho do texto.");
export const usuarioConta = z
  .string()
  .trim()
  .min(1, "Informe o nome de usuário.")
  .max(60, "Diminua o tamanho do texto.")
  .regex(
    /^[\p{L}\p{N}._@-]+$/u,
    "Use letras, números, ponto, hífen, sublinhado ou @ no usuário.",
  );
export const contaDados = z.object({
  nome: nomeConta,
  usuario: usuarioConta,
});
