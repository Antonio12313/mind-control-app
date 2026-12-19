import { Button } from "@/shared/ui/button";
import { useState } from "react";
import { Pencil } from "lucide-react";
import { Novo } from "@/shared/ui/base";
import { reais } from "@/shared/format";
import { useLeitura } from "../pacientes/interface";
import { EditorConvenio } from "./Editor";
import { calcularConvenio, listarConvenios } from "./service";
import type { Convenio } from "./schema";
import "./convenios.css";

const lista = () => listarConvenios();

export function Convenios({
  oculto,
  mostrar,
}: {
  oculto: boolean;
  mostrar?: () => void;
}) {
  const [aberto, definirAberto] = useState<Convenio | "novo" | null>(null);
  const [salvo, confirmar] = useState(false);
  const { valor, estado, recarregar } = useLeitura(lista, 0);
  if (oculto)
    return (
      <div className="painel">
        <p>
          Os convênios estão ocultos pelo modo de privacidade. Mostre os nomes e
          valores para editar.
        </p>
        {mostrar && (
          <Button className="primario mt-4" onClick={mostrar}>
            Mostrar nomes e valores
          </Button>
        )}
      </div>
    );
  if (!valor) return estado;
  return (
    <>
      <header className="topo">
        <div>
          <h1>Convênios</h1>
          <p>
            Valores pagos por sessão, duração considerada e prazo de repasse dos
            convênios.
          </p>
        </div>
        <Novo
          texto="Novo convênio"
          abrir={() => {
            definirAberto("novo");
            confirmar(false);
          }}
        />
      </header>
      {salvo && (
        <p role="status" className="verde">
          Convênio salvo.
        </p>
      )}
      <header className="secao">
        <h2>Convênios cadastrados</h2>
        <small>
          {valor.length} {valor.length === 1 ? "convênio" : "convênios"}
        </small>
      </header>
      {!valor.length ? (
        <div className="painel convenios-vazio">
          <p>
            Nenhum convênio cadastrado. Cadastre um convênio para vinculá-lo aos
            pacientes e calcular automaticamente o valor das sessões.
          </p>
          <Button
            className="primario"
            onClick={() => {
              definirAberto("novo");
              confirmar(false);
            }}
          >
            Cadastrar convênio
          </Button>
        </div>
      ) : (
        <div className="convenios-lista">
          {valor.map((convenio) => {
            const exemplo = calcularConvenio(convenio, 60);
            return (
              <div className="convenio-linha" key={convenio.id}>
                <div className="min-w-0">
                  <h3 className="serif">
                    {convenio.nome}
                    {!convenio.ativo && (
                      <span className="convenio-inativo">Inativo</span>
                    )}
                  </h3>
                  <p className="convenio-detalhe">
                    {reais(convenio.valor_sessao)} por sessão de{" "}
                    {convenio.duracao_sessao} min ·{" "}
                    {convenio.prazo_dias == null
                      ? "sem prazo definido"
                      : `prazo de ${convenio.prazo_dias} dias`}
                  </p>
                  <small className="convenio-exemplo">
                    Em 60 min: {exemplo.sessoes}{" "}
                    {exemplo.sessoes === 1 ? "sessão" : "sessões"} ×{" "}
                    {reais(convenio.valor_sessao)} = {reais(exemplo.valor)}
                  </small>
                </div>
                <Button
                  className="contorno"
                  aria-label={`Editar ${convenio.nome}`}
                  onClick={() => {
                    definirAberto(convenio);
                    confirmar(false);
                  }}
                >
                  <Pencil aria-hidden="true" />
                  Editar
                </Button>
              </div>
            );
          })}
        </div>
      )}
      {aberto && (
        <EditorConvenio
          convenio={aberto === "novo" ? undefined : aberto}
          fechar={() => definirAberto(null)}
          salvo={() => {
            definirAberto(null);
            confirmar(true);
            recarregar();
          }}
        />
      )}
    </>
  );
}
