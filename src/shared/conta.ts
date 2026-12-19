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

export const novaSenha = z
  .string()
  .refine(
    (s) => s.trim().length >= 6,
    "Use uma senha com pelo menos 6 caracteres.",
  )
  .refine(
    (s) => new TextEncoder().encode(s).length <= 1024,
    "A senha é muito longa.",
  );

export const alterarSenhaConta = z
  .object({
    senha_atual: z.string().refine((s) => !!s.trim(), "Informe a senha atual."),
    nova: novaSenha,
    confirmacao: z.string(),
  })
  .refine((d) => d.nova === d.confirmacao, {
    message: "As senhas não coincidem.",
    path: ["confirmacao"],
  });
