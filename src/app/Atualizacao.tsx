import { useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { CircleAlert, Download } from "lucide-react";
import { z } from "zod";
import { confirmar } from "@/shared/confirmar";
import { Button } from "@/shared/ui/button";

const novidade = z
  .object({ versao: z.string().min(1), notas: z.string().nullable() })
  .nullable();
type Novidade = z.infer<typeof novidade>;

const INTERVALO = 6 * 60 * 60_000;
const procurar = async () =>
  novidade.parse(await invoke("procurar_atualizacao"));
const mensagem = (erro: unknown) =>
  typeof erro === "string"
    ? erro
    : "Não consegui concluir a atualização. Tente novamente.";

function useInstalar() {
  const [ocupado, aguarde] = useState(false);
  const [erro, avisar] = useState("");
  async function instalar() {
    if (
      ocupado ||
      !(await confirmar(
        "Atualizar agora? O aplicativo vai fechar e abrir de novo, e você entrará com a sua senha. Antes, salve o que estiver preenchendo.",
      ))
    )
      return;
    aguarde(true);
    avisar("");
    try {
      // On success the app restarts, so this call never returns.
      await invoke("instalar_atualizacao");
    } catch (e) {
      avisar(mensagem(e));
      // The account may already be locked if only the last step failed.
      const aberta = await invoke("sessao_ativa").catch(() => null);
      if (!aberta) {
        await confirmar(mensagem(e));
        window.location.reload();
      }
    } finally {
      aguarde(false);
    }
  }
  return { ocupado, erro, instalar };
}

/** Looks for a new version after sign-in. Being offline is not an error here. */
export function AvisoAtualizacao() {
  const [nova, definir] = useState<Novidade>(null);
  const { ocupado, erro, instalar } = useInstalar();
  useEffect(() => {
    let ativo = true;
    const verificar = () =>
      void procurar().then(
        (valor) => {
          if (ativo) definir(valor);
        },
        () => {},
      );
    verificar();
    const timer = window.setInterval(verificar, INTERVALO);
    return () => {
      ativo = false;
      window.clearInterval(timer);
    };
  }, []);
  if (!nova) return null;
  return (
    <section className="base-novidade" aria-label="Atualização disponível">
      <p role="status">
        <Download />
        <span>
          {ocupado
            ? "Baixando a atualização. O aplicativo vai abrir de novo sozinho."
            : `Nova versão ${nova.versao} disponível.`}
        </span>
      </p>
      {erro && (
        <p role="alert" className="alerta">
          {erro}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button className="primario" disabled={ocupado} onClick={instalar}>
          {ocupado ? "Atualizando…" : "Atualizar agora"}
        </Button>
        <Button disabled={ocupado} onClick={() => definir(null)}>
          Depois
        </Button>
      </div>
    </section>
  );
}

export function Atualizacoes() {
  const [versao, definirVersao] = useState("");
  const [nova, definir] = useState<Novidade>();
  const [procurando, aguarde] = useState(false);
  const [falha, avisar] = useState("");
  const { ocupado, erro, instalar } = useInstalar();
  useEffect(() => {
    if (isTauri()) void invoke<string>("versao").then(definirVersao, () => {});
  }, []);
  if (!isTauri()) return null;

  async function verificar() {
    aguarde(true);
    avisar("");
    definir(undefined);
    try {
      definir(await procurar());
    } catch (e) {
      avisar(mensagem(e));
    } finally {
      aguarde(false);
    }
  }

  return (
    <section className="painel base-config">
      <h2>Atualizações</h2>
      <p>
        Versão instalada · {versao || "…"}
        <br />
        Ao entrar, o aplicativo consulta a internet só para saber se há versão
        nova. Nenhum dado de paciente é enviado.
      </p>
      {nova === null && (
        <p role="status">Você já está na versão mais recente.</p>
      )}
      {nova && (
        <div role="status">
          <p>
            <strong>Nova versão {nova.versao} disponível.</strong>
          </p>
          {nova.notas && <p className="whitespace-pre-wrap">{nova.notas}</p>}
        </div>
      )}
      {(falha || erro) && (
        <p role="alert" className="base-aviso">
          <CircleAlert />
          {falha || erro}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {nova ? (
          <Button className="primario" disabled={ocupado} onClick={instalar}>
            <Download />
            {ocupado ? "Atualizando…" : "Atualizar agora"}
          </Button>
        ) : (
          <Button
            className="contorno"
            disabled={procurando}
            onClick={verificar}
          >
            {procurando ? "Procurando…" : "Procurar atualização"}
          </Button>
        )}
      </div>
    </section>
  );
}
