import { Button } from "@/shared/ui/button";
import { useEffect, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { mensagem } from "./schema";

export function Erro({ texto }: { texto: string }) {
  return texto ? (
    <p role="alert" className="alerta">
      <TriangleAlert />
      {texto}
    </p>
  ) : null;
}
export function useLeitura<T>(
  carregar: (id: number) => Promise<T>,
  id: number,
  revisao = 0,
) {
  const [versao, atualizar] = useState(0);
  const [dados, definir] = useState<{ id: number; valor: T }>();
  const [erro, falha] = useState("");
  useEffect(() => {
    let ativo = true;
    carregar(id).then(
      (valor) => {
        if (ativo) {
          definir({ id, valor });
          falha("");
        }
      },
      () => {
        if (ativo) falha("Não foi possível abrir os dados.");
      },
    );
    return () => {
      ativo = false;
    };
  }, [carregar, id, versao, revisao]);
  const recarregar = () => atualizar((v) => v + 1);
  return {
    valor: !erro && dados?.id === id ? dados.valor : null,
    recarregar,
    estado: erro ? (
      <div>
        <Erro texto={erro} />
        <Button className="link" onClick={recarregar}>
          Tentar novamente
        </Button>
      </div>
    ) : (
      <p role="status">Carregando…</p>
    ),
  };
}
export function useAcao() {
  const [ocupado, ocupar] = useState(false),
    [erro, falha] = useState("");
  async function executar(acao: () => Promise<void>) {
    if (ocupado) return;
    ocupar(true);
    falha("");
    try {
      await acao();
    } catch (e) {
      falha(mensagem(e));
    } finally {
      ocupar(false);
    }
  }
  return { ocupado, erro, executar };
}
