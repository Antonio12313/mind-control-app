import React from "react";
import ReactDOM from "react-dom/client";
import { isTauri } from "@tauri-apps/api/core";
import { Base } from "./app/Base";
import App from "./App";
import { ValidacaoCampos } from "@/shared/ui/validacao";
import "@/styles/app.css";

async function iniciar() {
  if (!isTauri() && import.meta.env.DEV) {
    const { prepararNavegador } = await import("./dev/navegador");
    await prepararNavegador();
  }
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <ValidacaoCampos />
      <Base>{(bloquear) => <App bloquear={bloquear} />}</Base>
    </React.StrictMode>,
  );
}

void iniciar();
