import { useState } from "react";
import { Layout } from "@/app/layout";
import { Hoje } from "@/features/hoje/Hoje";
import { Ficha } from "@/features/pacientes/Ficha";
import { Dinheiro } from "@/features/dinheiro/Dinheiro";
import { Painel, Linha } from "@/shared/ui/base";
import { pacientes } from "@/app/demo";
import "@/styles/app.css";
export default function App() {
  const [pagina, set] = useState("Hoje"),
    [oculto, toggle] = useState(false),
    [id, escolher] = useState(3),
    [painel, abrir] = useState("");
  function ir(p: string) {
    if (["Pacientes", "Hoje", "Dinheiro"].includes(p)) {
      set(p);
      abrir("");
    } else abrir(p);
  }
  function ficha(id: number) {
    escolher(id);
    ir("Pacientes");
  }
  return (
    <Layout
      pagina={pagina}
      ir={ir}
      oculto={oculto}
      alternar={() => toggle(!oculto)}
    >
      {pagina === "Hoje" ? (
        <Hoje {...{ ir, oculto, abrir, ficha }} />
      ) : pagina === "Pacientes" ? (
        <Ficha {...{ id, oculto, abrir }} voltar={() => abrir("Pacientes")} />
      ) : (
        <Dinheiro {...{ oculto, abrir }} />
      )}
      {painel && (
        <Painel titulo={painel} fechar={() => abrir("")}>
          {["Pacientes", "Busca", "Agenda"].includes(painel) ? (
            pacientes.map((p) => (
              <Linha key={p.id} acao={() => ficha(p.id)}>
                {oculto ? "Paciente" : p.nome}
              </Linha>
            ))
          ) : (
            <p>Prévia com dados fictícios.</p>
          )}
        </Painel>
      )}
    </Layout>
  );
}
