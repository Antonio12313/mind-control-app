import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "./button";
import { teclaComando } from "./plataforma";
import { limites, mudarZoom, original, passoDaTecla, useZoom } from "./zoom";
import "./zoom.css";

/** Listens to the zoom shortcuts and shows the current size for a moment. */
export function AvisoZoom() {
  const zoom = useZoom();
  const [mudanca, definirMudanca] = useState(0);
  const aviso = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const passo = passoDaTecla(e);
      if (!passo) return;
      e.preventDefault();
      void mudarZoom(passo).catch(() => {});
    };
    const mostrar = () => definirMudanca((n) => n + 1);
    window.addEventListener("keydown", tecla);
    window.addEventListener("sencia-zoom", mostrar);
    return () => {
      window.removeEventListener("keydown", tecla);
      window.removeEventListener("sencia-zoom", mostrar);
    };
  }, []);

  useEffect(() => {
    if (!mudanca) return;
    // The top layer keeps the notice above open dialogs.
    aviso.current?.hidePopover?.();
    aviso.current?.showPopover?.();
    const timer = window.setTimeout(() => definirMudanca(0), 4000);
    return () => window.clearTimeout(timer);
  }, [mudanca]);

  if (!mudanca) return null;
  return (
    <div ref={aviso} popover="manual" className="zoom-aviso" role="status">
      <strong>{zoom}%</strong>
      <span>
        {zoom === original
          ? "Tamanho original"
          : `${teclaComando} 0 volta ao original`}
      </span>
    </div>
  );
}

export function TamanhoTela() {
  const zoom = useZoom();
  const mudar = (passo: Parameters<typeof mudarZoom>[0]) =>
    void mudarZoom(passo).catch(() => {});
  return (
    <section className="painel base-config">
      <h2>Tamanho da tela</h2>
      <p>
        Aumente ou diminua as letras e os botões. Pelo teclado, use{" "}
        {teclaComando} + para aumentar, {teclaComando} − para diminuir e{" "}
        {teclaComando} 0 para voltar ao original.
      </p>
      <div className="zoom-controle">
        <Button
          className="contorno"
          disabled={zoom === limites.menor}
          onClick={() => mudar("diminuir")}
        >
          <Minus />
          Diminuir
        </Button>
        <strong>{zoom}%</strong>
        <Button
          className="contorno"
          disabled={zoom === limites.maior}
          onClick={() => mudar("aumentar")}
        >
          <Plus />
          Aumentar
        </Button>
      </div>
      {zoom === original ? (
        <p>Este é o tamanho original.</p>
      ) : (
        <div>
          <Button className="contorno" onClick={() => mudar("original")}>
            Voltar ao tamanho original (100%)
          </Button>
        </div>
      )}
    </section>
  );
}
