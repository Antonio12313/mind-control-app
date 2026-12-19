import { Button } from "@/shared/ui/button";
import { useState } from "react";
import { Painel } from "@/shared/ui/base";
import { CampoMoeda, moedaInicial } from "@/shared/ui/campos";
import { Input } from "@/shared/ui/form";
import { Select } from "@/shared/ui/select";
import { centavos, reais } from "@/shared/format";
import {
  limparErrosFormulario,
  marcarErroCampo,
  marcarErroZod,
} from "@/shared/ui/validacao";
import { Aviso } from "../pacientes/schema";
import { Erro, useAcao } from "../pacientes/interface";
import { calcularConvenio, salvarConvenio } from "./service";
import type { Convenio } from "./schema";

export function EditorConvenio({
  convenio,
  fechar,
  salvo,
}: {
  convenio?: Convenio;
  fechar: () => void;
  salvo: () => void;
}) {
  const [valor, definirValor] = useState(moedaInicial(convenio?.valor_sessao));
  const [duracao, definirDuracao] = useState(
    String(convenio?.duracao_sessao ?? 30),
  );
  const { erro, ocupado, executar } = useAcao();
  const valorValido = valor.trim() ? centavos.safeParse(valor) : null;
  const duracaoNumero = Number(duracao);
  const previa =
    valorValido?.success && duracaoNumero > 0
      ? calcularConvenio(
          { valor_sessao: valorValido.data, duracao_sessao: duracaoNumero },
          60,
        )
      : null;
  return (
    <Painel
      titulo={convenio ? "Editar convênio" : "Novo convênio"}
      fechar={fechar}
    >
      <form
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          limparErrosFormulario(form);
          const dados = Object.fromEntries(new FormData(form));
          void executar(async () => {
            try {
              await salvarConvenio(dados, convenio?.id);
            } catch (err) {
              if (
                err instanceof Aviso &&
                err.message.includes("nome") &&
                marcarErroCampo(
                  form.querySelector('[name="nome"]'),
                  err.message,
                )
              )
                return;
              if (marcarErroZod(form, err)) return;
              throw err;
            }
            salvo();
          });
        }}
      >
        <label>
          Nome do convênio
          <Input
            name="nome"
            required
            maxLength={255}
            defaultValue={convenio?.nome ?? ""}
            autoFocus
          />
        </label>
        <CampoMoeda
          nome="valor_sessao"
          rotulo="Valor pago por sessão (R$)"
          valor={valor}
          onChange={definirValor}
          required
        />
        <label>
          Duração da sessão pelo convênio (minutos)
          <Input
            name="duracao_sessao"
            type="number"
            min={1}
            max={480}
            required
            value={duracao}
            onChange={(e) => definirDuracao(e.target.value)}
          />
        </label>
        <label>
          Prazo de pagamento do convênio (dias, opcional)
          <Input
            name="prazo_dias"
            type="number"
            min={0}
            max={3650}
            placeholder="Sem prazo definido"
            defaultValue={convenio?.prazo_dias ?? ""}
          />
        </label>
        <label>
          Situação
          <Select
            nome="ativo"
            rotuloAcessivel="Situação"
            inicial={String(convenio?.ativo ?? 1)}
            opcoes={[
              { valor: "1", rotulo: "Ativo" },
              { valor: "0", rotulo: "Inativo" },
            ]}
          />
        </label>
        <div className="convenios-previa">
          <p>
            O sistema arredonda para cima: cada fração da sessão do convênio
            conta como uma sessão inteira.
          </p>
          {previa && valorValido?.success && (
            <p>
              Exemplo em 60 min: {previa.sessoes}{" "}
              {previa.sessoes === 1 ? "sessão" : "sessões"} ×{" "}
              {reais(valorValido.data)} = <strong>{reais(previa.valor)}</strong>
              .
            </p>
          )}
        </div>
        <Erro texto={erro} />
        <Button className="primario" disabled={ocupado}>
          {ocupado ? "Salvando…" : "Salvar convênio"}
        </Button>
      </form>
    </Painel>
  );
}
