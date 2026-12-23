import { useState } from "react";
import { Pencil, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { confirmar } from "@/shared/confirmar";
import { dataBr, local } from "@/shared/datas";
import { Painel } from "@/shared/ui/base";
import { Button } from "@/shared/ui/button";
import { CampoData } from "@/shared/ui/CampoData";
import { Textarea } from "@/shared/ui/form";
import { limparErrosFormulario, marcarErroZod } from "@/shared/ui/validacao";
import { Erro, useAcao } from "../pacientes/interface";
import type { Paciente } from "../pacientes/schema";
import { niveisRisco, type AvaliacaoRisco } from "./schema";
import { excluirAvaliacao, salvarAvaliacao, type Prontuario } from "./service";

export function EditorRisco({
  paciente,
  avaliacao,
  fechar,
  salvo,
}: {
  paciente: number;
  avaliacao?: AvaliacaoRisco;
  fechar: () => void;
  salvo: () => void;
}) {
  const [data, definirData] = useState(avaliacao?.data ?? local());
  const [nivel, definirNivel] = useState<string>(avaliacao?.nivel ?? "");
  const [sujo, definirSujo] = useState(false);
  const { erro, ocupado, executar } = useAcao();
  const comRisco = !!nivel && nivel !== niveisRisco[0];
  return (
    <Painel
      titulo={avaliacao ? "Editar avaliação de risco" : "Avaliar risco"}
      fechar={async () => {
        if (!sujo || (await confirmar("Descartar as alterações?"))) fechar();
      }}
    >
      <form
        onChange={() => definirSujo(true)}
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          limparErrosFormulario(form);
          const campos = new FormData(form);
          void executar(async () => {
            try {
              await salvarAvaliacao(
                paciente,
                {
                  data,
                  nivel,
                  observado: campos.get("observado"),
                  conduta: campos.get("conduta"),
                },
                avaliacao?.id,
              );
            } catch (error) {
              if (marcarErroZod(form, error)) return;
              throw error;
            }
            salvo();
          });
        }}
      >
        <label>
          Data da avaliação
          <CampoData
            name="data"
            value={data}
            onChange={(v) => {
              definirData(v);
              definirSujo(true);
            }}
            required
          />
        </label>
        <fieldset className="risco-niveis">
          <legend>Risco de suicídio</legend>
          {niveisRisco.map((n) => (
            <label key={n}>
              <input
                type="radio"
                name="nivel"
                value={n}
                required
                checked={nivel === n}
                onChange={() => definirNivel(n)}
              />
              {n}
            </label>
          ))}
        </fieldset>
        <label>
          O que foi observado (opcional)
          <Textarea
            name="observado"
            rows={3}
            maxLength={5000}
            defaultValue={avaliacao?.observado}
          />
        </label>
        <label>
          {comRisco ? "Conduta tomada" : "Conduta tomada (opcional)"}
          <Textarea
            name="conduta"
            rows={3}
            maxLength={5000}
            required={comRisco}
            defaultValue={avaliacao?.conduta}
            placeholder="Quem foi avisado, encaminhamento, combinados e retorno."
          />
        </label>
        <Erro texto={erro} />
        <Button className="primario" disabled={ocupado}>
          {ocupado ? "Salvando…" : "Salvar avaliação"}
        </Button>
      </form>
    </Painel>
  );
}

export function PainelRisco({
  p,
  dados,
  avaliar,
  recarregar,
}: {
  p: Paciente;
  dados: Prontuario;
  avaliar: (avaliacao?: AvaliacaoRisco) => void;
  recarregar: () => void;
}) {
  const [historico, ver] = useState(false);
  const { erro, ocupado, executar } = useAcao();
  const { avaliacoes } = dados;
  const ultima = avaliacoes[0];
  return (
    <section
      className="painel risco"
      data-alerta={p.risco === 1 || undefined}
      aria-label="Risco de suicídio"
    >
      <ShieldAlert aria-hidden="true" />
      <div className="risco-texto">
        <h2>Risco de suicídio</h2>
        {ultima ? (
          <>
            <p>
              <strong>{ultima.nivel}</strong> · avaliado em{" "}
              {dataBr(ultima.data)}
            </p>
            {ultima.conduta && (
              <p className="risco-conduta">Conduta: {ultima.conduta}</p>
            )}
            {p.risco === 1 && !p.nivel_risco && (
              <p className="alerta">
                A anamnese indicou risco depois dessa avaliação. Avalie de novo.
              </p>
            )}
          </>
        ) : (
          <p>
            {p.risco === 1
              ? "Indicado na anamnese, ainda sem avaliação registrada."
              : "Nenhuma avaliação registrada."}
          </p>
        )}
      </div>
      <div className="acoes">
        {!!avaliacoes.length && (
          <Button className="link" onClick={() => ver(true)}>
            Ver histórico ({avaliacoes.length})
          </Button>
        )}
        <Button className="contorno" onClick={() => avaliar()}>
          <Plus />
          Avaliar risco
        </Button>
      </div>
      {historico && (
        <Painel titulo="Avaliações de risco" fechar={() => ver(false)}>
          <Erro texto={erro} />
          {!avaliacoes.length && <p>Nenhuma avaliação registrada.</p>}
          {avaliacoes.map((v) => (
            <article className="risco-avaliacao" key={v.id}>
              <header>
                <h3>
                  {dataBr(v.data)} · {v.nivel}
                </h3>
                <div className="acoes">
                  <Button
                    title="Editar avaliação"
                    aria-label={`Editar avaliação de ${dataBr(v.data)}`}
                    className="ficha-excluir"
                    onClick={() => {
                      ver(false);
                      avaliar(v);
                    }}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    title="Excluir avaliação"
                    aria-label={`Excluir avaliação de ${dataBr(v.data)}`}
                    className="ficha-excluir"
                    disabled={ocupado}
                    onClick={() =>
                      void executar(async () => {
                        if (
                          !(await confirmar(
                            `Excluir a avaliação de risco de ${dataBr(v.data)}? Não é possível desfazer.`,
                          ))
                        )
                          return;
                        await excluirAvaliacao(p.id, v.id);
                        recarregar();
                      })
                    }
                  >
                    <Trash2 />
                  </Button>
                </div>
              </header>
              {v.observado && <p>{v.observado}</p>}
              {v.conduta && (
                <p>
                  <strong>Conduta:</strong> {v.conduta}
                </p>
              )}
              {v.editado_em && (
                <small>Editada em {dataBr(v.editado_em.slice(0, 10))}</small>
              )}
            </article>
          ))}
        </Painel>
      )}
    </section>
  );
}
