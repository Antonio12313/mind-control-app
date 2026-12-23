import { ZodError } from "zod";
import { marcarErroCampo } from "@/shared/ui/validacao";

const campos: Record<string, string> = {
  nome: "pessoa_nome",
  telefone: "pessoa_telefone",
  cpf: "pessoa_cpf",
  papeis: "responsavel_legal",
};
export function marcarErroPessoa(form: HTMLFormElement, erro: unknown) {
  if (!(erro instanceof ZodError)) return false;
  const [falha] = erro.issues;
  const nome = campos[String(falha?.path[0])];
  return (
    !!nome &&
    marcarErroCampo(form.querySelector(`[name="${nome}"]`), falha.message)
  );
}
