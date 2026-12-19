import { Button } from "@/shared/ui/button";
import { useEffect, useState, type FormEvent } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { Seguranca } from "@/app/Base";
import { Input } from "@/shared/ui/form";
import { limparErrosFormulario, marcarErroZod } from "@/shared/ui/validacao";
import { mensagem } from "@/features/pacientes/schema";
import { carregarProfissional, salvarProfissional } from "./service";

type Profissional = { nome: string; crp: string; tempo_bloqueio: number };
type Conta = { id: string; nome: string; usuario: string };

export function Ajustes({
  bloquear,
  oculto = false,
}: {
  bloquear?: () => void;
  oculto?: boolean;
}) {
  const [dados, definir] = useState<Profissional>();
  const [erro, avisar] = useState("");
  const [salvo, confirmar] = useState(false);
  const [ocupado, aguarde] = useState(false);
  const [contas, definirContas] = useState<Conta[]>([]);

  useEffect(() => {
    if (isTauri())
      void invoke<Conta[]>("contas")
        .then(definirContas)
        .catch(() => {});
  }, []);

  useEffect(() => {
    let ativo = true;
    carregarProfissional().then(
      (valor) => {
        if (ativo) definir(valor);
      },
      () => {
        if (ativo) avisar("Não foi possível abrir os ajustes.");
      },
    );
    return () => {
      ativo = false;
    };
  }, []);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado) return;
    const form = e.currentTarget;
    limparErrosFormulario(form);
    aguarde(true);
    avisar("");
    confirmar(false);
    try {
      const campos = Object.fromEntries(new FormData(form));
      await salvarProfissional(campos);
      window.dispatchEvent(new Event("sencia-config"));
      confirmar(true);
    } catch (error) {
      if (!marcarErroZod(form, error)) avisar(mensagem(error));
    } finally {
      aguarde(false);
    }
  }

  return (
    <>
      <header className="topo">
        <div>
          <h1>Ajustes</h1>
          <p>Dados da profissional e cópias de segurança do consultório.</p>
        </div>
      </header>
      {oculto ? (
        <div className="painel">
          <p>
            Nome, CRP e contas estão ocultos pelo modo de privacidade. Mostre os
            nomes e valores para editar os ajustes.
          </p>
        </div>
      ) : !dados ? (
        erro ? (
          <div className="painel">
            <p role="alert" className="alerta">
              {erro}
            </p>
            <Button
              className="contorno"
              onClick={() => {
                avisar("");
                void carregarProfissional().then(definir, () =>
                  avisar("Não foi possível abrir os ajustes."),
                );
              }}
            >
              Tentar novamente
            </Button>
          </div>
        ) : (
          <p role="status">Carregando ajustes…</p>
        )
      ) : (
        <form className="painel grid gap-4" onSubmit={enviar}>
          <h2>Profissional</h2>
          <label>
            Nome profissional
            <Input
              name="nome"
              defaultValue={dados.nome}
              maxLength={255}
              autoComplete="off"
            />
          </label>
          <label>
            CRP
            <Input
              name="crp"
              defaultValue={dados.crp}
              maxLength={60}
              autoComplete="off"
            />
          </label>
          <label>
            Bloqueio automático por inatividade (minutos)
            <Input
              name="tempo_bloqueio"
              type="number"
              min={1}
              max={120}
              required
              defaultValue={dados.tempo_bloqueio}
            />
          </label>
          {erro && (
            <p role="alert" className="alerta">
              {erro}
            </p>
          )}
          {salvo && <p role="status">Ajustes salvos.</p>}
          <Button className="primario" disabled={ocupado}>
            {ocupado ? "Salvando…" : "Salvar ajustes"}
          </Button>
        </form>
      )}
      <section className="painel base-config">
        <h2>Contas</h2>
        {contas.map((c) => (
          <p key={c.id}>{oculto ? "Conta" : `${c.nome} · @${c.usuario}`}</p>
        ))}
        <p>
          Cada conta tem o próprio banco criptografado. Para entrar em outra
          conta ou criar uma nova, bloqueie o aplicativo e escolha a conta na
          tela de entrada.
        </p>
        {bloquear && (
          <Button className="contorno" onClick={bloquear}>
            Sair e trocar de conta
          </Button>
        )}
      </section>
      <Seguranca />
    </>
  );
}
