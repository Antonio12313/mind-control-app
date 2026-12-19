import { z } from "zod";
import { consultar, executarTransacao } from "@/shared/db";

export const temas = ["auto", "claro", "escuro"] as const;
const profissional = z.object({
  nome: z.string().trim().max(255),
  crp: z.string().trim().max(60),
});

export async function carregarProfissional() {
  const [config] = await consultar<{ nome: string | null; crp: string | null }>(
    "SELECT nome,crp FROM configuracoes WHERE id=1",
  );
  return profissional.parse({
    nome: config?.nome ?? "",
    crp: config?.crp ?? "",
  });
}

export function salvarProfissional(dados: unknown) {
  const p = profissional.parse(dados);
  return executarTransacao([
    {
      sql: "UPDATE configuracoes SET nome=?,crp=?,atualizado_em=datetime('now','localtime') WHERE id=1",
      params: [p.nome, p.crp],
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
