import { driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";
import "./tutorial.css";
import { criarPassos, partes, type Passo } from "./passos";
import { acompanharExemplo, type Exemplo } from "./service";

export type Saida = { concluido: boolean; exemplo?: Exemplo };

const erroNaJanela = () =>
  document.querySelector(
    "dialog[open] .campo-invalido, dialog[open] .campo-erro",
  )
    ? "Corrija o campo em vermelho e tente de novo."
    : document.querySelector('dialog[open] form [role="alert"]')?.textContent;

/** The balloon renders HTML, and form errors may quote what was typed. */
function textoPuro(texto: string) {
  const el = document.createElement("span");
  el.textContent = texto;
  return el.innerHTML;
}

function permitidos({ permitir }: Passo) {
  // Menus opened by a field, and fields that need fixing, stay usable.
  const seletores = [
    ".select-conteudo",
    ".calendario",
    "dialog[open] .campo-invalido",
    ...(permitir ? [permitir] : []),
  ];
  return () => [...document.querySelectorAll(seletores.join(","))];
}

/** Starts the guided tour. Returns a function that stops it silently. */
export async function guiar(aoSair: (saida: Saida) => void) {
  const acompanhamento = await acompanharExemplo();
  const passos = criarPassos(acompanhamento);
  let concluido = false;
  let silencioso = false;

  function avancar(indice: number) {
    let proximo = indice + 1;
    while (passos[proximo]?.pula?.()) proximo++;
    if (proximo < passos.length) guia.moveTo(proximo);
    else {
      concluido = true;
      guia.destroy();
    }
  }
  function tentar(indice: number) {
    const motivo = passos[indice].impede?.();
    if (motivo) guia.nudge(textoPuro(motivo));
    else avancar(indice);
  }
  /** Watches the screen until the person has done what the step asks. */
  function vigiar(indice: number, signal: AbortSignal) {
    const { pronto, impede } = passos[indice];
    if (!pronto) return;
    let ultimo: string | null | undefined;
    let ocupado = false;
    const relogio = window.setInterval(async () => {
      if (ocupado) return;
      ocupado = true;
      const feito = await Promise.resolve(pronto()).catch(() => false);
      ocupado = false;
      if (signal.aborted) return;
      if (feito) {
        window.clearInterval(relogio);
        avancar(indice);
        return;
      }
      const motivo = impede?.() ?? erroNaJanela();
      if (motivo && motivo !== ultimo) guia.nudge(textoPuro(motivo));
      ultimo = motivo;
    }, 150);
    signal.addEventListener("abort", () => window.clearInterval(relogio));
  }

  const etapas = passos.map((p, i): DriveStep => {
    const acao = !!p.faca;
    const volta = i > 0 && !passos[i - 1].faca && !p.pula;
    return {
      element: p.alvo as DriveStep["element"],
      disableActiveInteraction: p.soOlhar,
      allowedElements: permitidos(p),
      focus: p.impede && !acao ? "element" : "popover",
      popover: {
        title: p.titulo,
        description: p.texto,
        instruction: p.faca,
        side: p.lado,
        progressText: `Parte ${p.parte + 1} de ${partes.length} · ${partes[p.parte]}`,
        showButtons: [
          ...(acao ? [] : (["next"] as const)),
          ...(volta ? (["previous"] as const) : []),
          "close",
        ],
        onNextClick: () => tentar(i),
      },
      onHighlighted: (_, __, { signal }) => {
        if (!signal) return;
        vigiar(i, signal);
        // Enter would send the form before the tour gets there.
        window.addEventListener(
          "keydown",
          (e) => {
            if (
              e.key !== "Enter" ||
              acao ||
              !(e.target instanceof HTMLInputElement)
            )
              return;
            e.preventDefault();
            e.stopPropagation();
            tentar(i);
          },
          { capture: true, signal },
        );
      },
    };
  });

  const guia = driver({
    steps: etapas,
    popoverClass: "tutorial",
    showProgress: true,
    nextBtnText: "Continuar",
    prevBtnText: "Voltar",
    doneBtnText: "Terminar",
    closeBtnLabel: "Sair do tutorial",
    overlayColor: "#160f0b",
    overlayOpacity: 0.6,
    stagePadding: 6,
    stageRadius: 10,
    animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    duration: 250,
    // Esc and arrows keep working in the forms. The tour leaves by its button.
    allowKeyboardControl: false,
    overlayClickBehavior: "none",
    waitForElement: 4000,
    waitForRemovedElement: 900,
    onElementMissing: "previousAction",
    onDestroyed: () => {
      if (!silencioso) aoSair({ concluido, exemplo: acompanhamento.exemplo });
    },
  });
  guia.drive();
  return () => {
    silencioso = true;
    if (guia.isActive()) guia.destroy();
  };
}
