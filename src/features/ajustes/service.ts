import { z } from "zod";
import { consultar, executarTransacao } from "@/shared/db";

export const temas = ["auto", "claro", "escuro"] as const;
const profissional = z.object({
  nome: z.string().trim().max(255),
  crp: z.string().trim().max(60),
  tempo_bloqueio: z.coerce
    .number()
    .int()
    .min(1, "Use pelo menos 1 minuto.")
    .max(120, "Use no máximo 120 minutos."),
});

export async function carregarProfissional() {
  const [config] = await consultar<{
    nome: string | null;
    crp: string | null;
    tempo_bloqueio: number | null;
  }>("SELECT nome,crp,tempo_bloqueio FROM configuracoes WHERE id=1");
  return profissional.parse({
    nome: config?.nome ?? "",
    crp: config?.crp ?? "",
    tempo_bloqueio: config?.tempo_bloqueio ?? 10,
  });
}

export function salvarProfissional(dados: unknown) {
  const p = profissional.parse(dados);
  return executarTransacao([
    {
      sql: "UPDATE configuracoes SET nome=?,crp=?,tempo_bloqueio=?,atualizado_em=datetime('now','localtime') WHERE id=1",
      params: [p.nome, p.crp, p.tempo_bloqueio],
    },
  ]);
}

export async function carregarTema() {
  const [config] = await consultar<{ tema: string | null }>(
    "SELECT tema FROM configuracoes WHERE id=1",
  );
  const tema = z.enum(temas).safeParse(config?.tema);
  return tema.success ? tema.data : "auto";
}

export function salvarTema(tema: string) {
  const validado = z.enum(temas).parse(tema);
  return executarTransacao([
    {
      sql: "UPDATE configuracoes SET tema=?,atualizado_em=datetime('now','localtime') WHERE id=1",
      params: [validado],
    },
  ]);
}
