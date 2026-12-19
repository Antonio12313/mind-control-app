import React from "react";
import ReactDOM from "react-dom/client";
import { Base } from "./app/Base";
import App from "./App";
import "@/styles/app.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <Base>{(bloquear) => <App bloquear={bloquear} />}</Base>
  </React.StrictMode>,
);
