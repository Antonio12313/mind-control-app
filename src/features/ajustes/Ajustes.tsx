import { useEffect, useState, type FormEvent } from "react";
import { Seguranca } from "@/app/Base";
import { mensagem } from "@/features/pacientes/schema";
import { carregarProfissional, salvarProfissional } from "./service";

type Profissional = { nome: string; crp: string };

export function Ajustes() {
  const [dados, definir] = useState<Profissional>();
  const [erro, avisar] = useState("");
  const [salvo, confirmar] = useState(false);
  const [ocupado, aguarde] = useState(false);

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
    aguarde(true);
    avisar("");
    confirmar(false);
    try {
      const campos = Object.fromEntries(new FormData(e.currentTarget));
      await salvarProfissional(campos);
      confirmar(true);
    } catch (error) {
      avisar(mensagem(error));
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
      {!dados ? (
        erro ? (
          <p role="alert" className="alerta">
            {erro}
          </p>
        ) : (
          <p role="status">Carregando ajustes…</p>
        )
      ) : (
        <form className="painel grid gap-4" onSubmit={enviar}>
          <h2>Profissional</h2>
          <label>
            Nome profissional
            <input
              name="nome"
              defaultValue={dados.nome}
              maxLength={255}
              autoComplete="off"
            />
          </label>
          <label>
            CRP
            <input
              name="crp"
              defaultValue={dados.crp}
              maxLength={60}
              autoComplete="off"
            />
          </label>
          {erro && (
            <p role="alert" className="alerta">
              {erro}
            </p>
          )}
          {salvo && <p role="status">Ajustes salvos.</p>}
          <button className="primario" disabled={ocupado}>
            {ocupado ? "Salvando…" : "Salvar ajustes"}
          </button>
        </form>
      )}
      <Seguranca />
    </>
  );
}
