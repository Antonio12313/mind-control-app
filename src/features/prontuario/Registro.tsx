import { Button } from "@/shared/ui/button";
import { useState } from "react";
import { CampoData } from "@/shared/ui/CampoData";
import { Painel } from "@/shared/ui/base";
import { Select } from "@/shared/ui/select";
import { Input, Textarea } from "@/shared/ui/form";
import { confirmar } from "@/shared/confirmar";
import { dataBr, hora } from "@/shared/datas";
import {
  limparErrosFormulario,
  marcarErroCampo,
  marcarErroZod,
} from "@/shared/ui/validacao";
import { Erro, useAcao } from "../pacientes/interface";
import { humores, type Historico, type Registro } from "./schema";
import { novoRegistro, salvarRegistro, type Prontuario } from "./service";

export function EditorRegistro({
  paciente,
  sessao,
  dados,
  editar,
  fechar,
  salvo,
}: {
  paciente: number;
  sessao?: number;
  dados: Prontuario;
  editar?: Historico;
  fechar: () => void;
  salvo: () => void;
}) {
  const anterior = editar ?? dados.registros.find((r) => r.sessao === sessao);
  const [r, definir] = useState<Registro>(
    () => anterior ?? novoRegistro(dados.sessoes.find((s) => s.id === sessao)),
  );
  const { ocupado, erro, executar } = useAcao();
  const [sujo, definirSujo] = useState(false);
  async function fecharRegistro() {
    if (sujo && !(await confirmar("Descartar este registro de sessão?")))
      return;
    fechar();
  }
  const escolhas = dados.sessoes.filter(
    (s) =>
      (s.status === "Realizada" || s.id === r.sessao) &&
      !dados.registros.some((v) => v.sessao === s.id && v.id !== anterior?.id),
  );
  return (
    <Painel
      titulo={anterior ? "Editar registro" : "Novo registro"}
      fechar={fecharRegistro}
    >
      <form
        onChange={() => definirSujo(true)}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.requestSubmit();
          }
        }}
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          limparErrosFormulario(form);
          void executar(async () => {
            try {
              await salvarRegistro(paciente, r, anterior?.id);
            } catch (erro) {
              if (marcarErroZod(form, erro)) return;
              if (
                erro instanceof Error &&
                erro.message.includes("data do registro")
              ) {
                if (
                  marcarErroCampo(
                    form.querySelector('[name="data"]'),
                    erro.message,
                  )
                )
                  return;
              }
              if (erro instanceof Error && erro.message.includes("sessão")) {
                if (
                  marcarErroCampo(
                    form.querySelector('[name="sessao"]'),
                    erro.message,
                  )
                )
                  return;
              }
              throw erro;
            }
            definirSujo(false);
            salvo();
          });
        }}
      >
        <label>
          Sessão vinculada
          <Select
            nome="sessao"
            valor={r.sessao === null ? "" : String(r.sessao)}
            aoMudar={(v) => {
              const s = escolhas.find((item) => item.id === Number(v));
              definir({ ...r, sessao: s?.id ?? null, data: s?.data ?? r.data });
              definirSujo(true);
            }}
            opcoes={[
              { valor: "", rotulo: "Sem vínculo" },
              ...escolhas.map((s) => ({
                valor: String(s.id),
                rotulo: `${dataBr(s.data)} · ${hora(s.inicio)}`,
              })),
            ]}
            rotuloAcessivel="Sessão vinculada"
          />
        </label>
        <label>
          Data
          <CampoData
            name="data"
            required
            value={r.data}
            onChange={(data) => definir({ ...r, data })}
          />
        </label>
        {(["chegou", "humor", "saiu"] as const).map((k, i) => (
          <fieldset key={k}>
            <legend>
              {["Como chegou", "Humor na sessão", "Como saiu"][i]}
            </legend>
            <div className="flex flex-wrap gap-1 mt-1">
              {humores.map((v) => (
                <Button
                  type="button"
                  key={v}
                  className={r[k] === v ? "primario" : "contorno"}
                  style={{ padding: "3px 9px", fontSize: 14 }}
                  aria-pressed={r[k] === v}
                  onClick={() => definir({ ...r, [k]: r[k] === v ? null : v })}
                >
                  {v}
                </Button>
              ))}
            </div>
          </fieldset>
        ))}
        <label>
          Demanda principal
          <Input
            name="demanda"
            required
            maxLength={255}
            value={r.demanda}
            onChange={(e) => definir({ ...r, demanda: e.target.value })}
          />
        </label>
        <label>
          Anotações
          <Textarea
            rows={6}
            maxLength={2000}
            value={r.anotacoes}
            onChange={(e) => definir({ ...r, anotacoes: e.target.value })}
          />
        </label>
        <Erro texto={erro} />
        <div className="par">
          <small>Ctrl ou ⌘ + Enter</small>
          <Button className="primario" disabled={ocupado}>
            Salvar registro
          </Button>
        </div>
      </form>
    </Painel>
  );
}
