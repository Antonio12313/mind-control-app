import { useCallback, useEffect, useRef, useState } from "react";
import { GraduationCap } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Painel } from "@/shared/ui/base";
import { Erro, useAcao } from "@/features/pacientes/interface";
import type { Saida } from "./guia";
import { apagarExemplo } from "./service";
import "./tutorial.css";

const evento = "sencia-tutorial";

/** Asks new accounts about the tutorial, runs it and offers the cleanup. */
export function Tutorial({
  contaNova,
  preparar,
  apagado,
}: {
  contaNova: boolean;
  preparar: () => void;
  apagado: () => void;
}) {
  const [pergunta, perguntar] = useState(contaNova);
  const [saida, encerrar] = useState<Saida>();
  const parar = useRef<() => void>(undefined);
  const montado = useRef(true);
  const { erro, ocupado, executar } = useAcao();

  const iniciar = useCallback(async () => {
    perguntar(false);
    parar.current?.();
    preparar();
    const { guiar } = await import("./guia");
    const fim = await guiar((resultado) => {
      if (!resultado.exemplo) return;
      preparar();
      encerrar(resultado);
    });
    if (montado.current) parar.current = fim;
    else fim();
  }, [preparar]);

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
      parar.current?.();
    };
  }, []);
  useEffect(() => {
    const abrir = () => void iniciar();
    window.addEventListener(evento, abrir);
    return () => window.removeEventListener(evento, abrir);
  }, [iniciar]);

  if (pergunta)
    return (
      <Painel
        className="tutorial-janela"
        titulo="Primeira vez por aqui?"
        fechar={() => perguntar(false)}
      >
        <p>
          O tutorial ensina usando: você cadastra um paciente de exemplo, marca
          uma sessão, atende e recebe. No fim, dá para apagar tudo.
        </p>
        <p>Se preferir deixar para depois, ele fica em Ajustes.</p>
        <div className="tutorial-acoes">
          <Button className="contorno" onClick={() => perguntar(false)}>
            Agora não
          </Button>
          <Button
            className="primario"
            data-autofocus
            onClick={() => void iniciar()}
          >
            <GraduationCap />
            Fazer o tutorial
          </Button>
        </div>
      </Painel>
    );
  if (!saida?.exemplo) return null;
  const { concluido, exemplo } = saida;
  return (
    <Painel
      className="tutorial-janela"
      titulo={
        concluido ? "Pronto, você já sabe o caminho" : "Tutorial encerrado"
      }
      fechar={() => encerrar(undefined)}
    >
      {concluido && (
        <p>
          Cadastrar, marcar, atender e receber: é sempre essa sequência. Para
          rever, abra o tutorial em Ajustes.
        </p>
      )}
      <p>
        Apagar <strong>{exemplo.nome}</strong>, com a sessão, as anotações e o
        pagamento do tutorial?
      </p>
      <Erro texto={erro} />
      <div className="tutorial-acoes">
        <Button
          className="contorno"
          disabled={ocupado}
          onClick={() => encerrar(undefined)}
        >
          Manter o exemplo
        </Button>
        <Button
          className="primario"
          data-autofocus
          disabled={ocupado}
          onClick={() =>
            void executar(async () => {
              await apagarExemplo(exemplo.id);
              encerrar(undefined);
              apagado();
            })
          }
        >
          {ocupado ? "Apagando…" : "Apagar o exemplo"}
        </Button>
      </div>
    </Painel>
  );
}

export function TutorialAjustes() {
  return (
    <section className="painel base-config">
      <h2>Tutorial</h2>
      <p>
        Um atendimento completo, passo a passo, com um paciente de exemplo que
        pode ser apagado no fim.
      </p>
      <div>
        <Button
          className="contorno"
          onClick={() => window.dispatchEvent(new Event(evento))}
        >
          <GraduationCap />
          Fazer o tutorial
        </Button>
      </div>
    </section>
  );
}
