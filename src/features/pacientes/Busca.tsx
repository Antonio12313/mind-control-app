import { useEffect, useState } from "react";
import { Linha, Painel } from "@/shared/ui/base";
import { Input } from "@/shared/ui/form";
import { dataBr } from "@/shared/datas";
import { filtrar, pacientes } from "./service";
import { nomeDe, type Paciente } from "./schema";

export function BuscaPaciente({
  oculto,
  fechar,
  ficha,
}: {
  oculto: boolean;
  fechar: () => void;
  ficha: (id: number) => void;
}) {
  const [lista, definir] = useState<Paciente[]>();
  const [termo, buscar] = useState("");
  const [falhou, avisar] = useState(false);

  useEffect(() => {
    let ativo = true;
    pacientes().then(
      (valor) => {
        if (ativo) definir(valor);
      },
      () => {
        if (ativo) avisar(true);
      },
    );
    return () => {
      ativo = false;
    };
  }, []);

  const achados = lista ? filtrar(lista, termo, "", "", false) : [];
  return (
    <Painel titulo="Buscar paciente" fechar={fechar}>
      <Input
        data-autofocus
        autoFocus
        type="search"
        aria-label="Nome ou CPF do paciente"
        placeholder="Nome ou CPF"
        value={termo}
        onChange={(e) => buscar(e.target.value)}
      />
      {falhou ? (
        <p role="alert" className="alerta">
          Não foi possível carregar os pacientes.
        </p>
      ) : !lista ? (
        <p role="status">Carregando pacientes…</p>
      ) : !achados.length ? (
        <p>Nenhum paciente ativo encontrado.</p>
      ) : (
        achados.map((p) => {
          const [data, hora] = p.proxima?.split(" ") ?? [];
          return (
            <Linha
              key={p.id}
              acao={() => {
                fechar();
                ficha(p.id);
              }}
            >
              <span>{oculto ? "Paciente" : nomeDe(p)}</span>
              {p.proxima && (
                <small>
                  Próxima sessão · {dataBr(data)} {hora}
                </small>
              )}
            </Linha>
          );
        })
      )}
    </Painel>
  );
}
