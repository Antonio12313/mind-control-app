import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Phone,
  TriangleAlert,
  BookOpen,
  ChevronDown,
  Pencil,
  CalendarPlus,
  FileDown,
  Trash2,
} from "lucide-react";
import { dataBr, idade, local } from "@/shared/datas";
import { iniciais, reais } from "@/shared/format";
import { Abas, Novo } from "@/shared/ui/base";
import { Cadastro } from "./Cadastro";
import { Erro, useAcao, useLeitura } from "./interface";
import { nomeDe } from "./schema";
import { pacientes, pagamentos as listar } from "./service";
import { EditorAnamnese } from "../prontuario/Anamnese";
import { EditorRegistro } from "../prontuario/Registro";
import {
  carregar,
  desfazer,
  excluirRegistro,
  resumo,
} from "../prontuario/service";
import type { Historico } from "../prontuario/schema";

type Props = {
  id: number;
  oculto: boolean;
  voltar: () => void;
  agendar: (id: number) => void;
  pagamentos: () => void;
  mostrar: () => void;
  sessao?: number;
};

async function ler(id: number) {
  const [[p], dados] = await Promise.all([pacientes(id), carregar(id)]);
  if (!p) throw new Error();
  return { p, dados };
}

function Pagamentos({ id, abrir }: { id: number; abrir: () => void }) {
  const { valor, estado } = useLeitura(listar, id);
  if (!valor) return estado;
  return (
    <>
      <header className="secao">
        <h2>Pagamentos</h2>
        <button className="contorno" onClick={abrir}>
          Ver em Dinheiro
        </button>
      </header>
      {!valor.length && <p>Nenhum lançamento vinculado a este cadastro.</p>}
      {valor.map((l, i) => (
        <div className="cobranca" key={i}>
          <span>{l.descricao}</span>
          <time>{dataBr(l.competencia)}</time>
          <strong>{reais(l.valor)}</strong>
          <small>{l.status}</small>
        </div>
      ))}
    </>
  );
}

export function Ficha(props: Props) {
  if (props.oculto)
    return (
      <div className="painel">
        <h1>Ficha oculta</h1>
        <p>
          Nomes, valores e dados clínicos estão ocultos pelo modo de
          privacidade.
        </p>
        <div className="acoes mt-4">
          <button className="primario" onClick={props.mostrar}>
            Mostrar nomes e valores
          </button>
          <button className="contorno" onClick={props.voltar}>
            Voltar
          </button>
        </div>
      </div>
    );
  return <Conteudo key={props.id + "-" + props.sessao} {...props} />;
}
function Conteudo({ id, voltar, agendar, pagamentos, sessao }: Props) {
  const { valor, estado, recarregar } = useLeitura(ler, id);
  const [aba, mudar] = useState("Prontuário");
  const [anamnese, abrir] = useState(false);
  const [registro, editar] = useState<Historico | "novo" | "vinculado" | null>(
    sessao ? "vinculado" : null,
  );
  const [excluido, guardar] = useState<Historico>();
  const [retorno, avisar] = useState("");
  const { erro, ocupado, executar } = useAcao();
  if (!valor) return estado;
  const { p, dados } = valor,
    a = dados.anamnese;
  const nome = nomeDe(p);
  return (
    <>
      <div className="fixo">
        <button className="link" onClick={voltar}>
          <ArrowLeft />
          Pacientes
        </button>
        <header className="topo ficha">
          <div className="flex items-center gap-4 min-w-0">
            <div className="avatar shrink-0">{iniciais(nome)}</div>
            <div className="min-w-0">
              <h1 className="serif truncate" title={nome}>
                {nome}
              </h1>
              <p className="flex-wrap">
                {idade(p.nascimento, local())}{" "}
                {p.telefone && (
                  <>
                    <Phone />
                    {p.telefone}
                  </>
                )}{" "}
                {p.risco === 1 && (
                  <span className="alerta">
                    <TriangleAlert />
                    Risco de suicídio
                  </span>
                )}
              </p>
            </div>
          </div>
          {p.arquivado_em ? (
            <small>Cadastro arquivado</small>
          ) : (
            <button className="primario" onClick={() => agendar(id)}>
              <CalendarPlus />
              Agendar
            </button>
          )}
        </header>
        <Abas
          opcoes={["Prontuário", "Cadastro", "Pagamentos"]}
          ativa={aba}
          mudar={mudar}
        />
      </div>
      {aba === "Cadastro" ? (
        <Cadastro p={p} voltar={voltar} atualizar={recarregar} />
      ) : aba === "Pagamentos" ? (
        <Pagamentos id={id} abrir={pagamentos} />
      ) : (
        <>
          {a ? (
            <details className="painel">
              <summary>
                <BookOpen />
                Anamnese{" "}
                <small>
                  {a.rascunho ? "Rascunho" : "Atualizada"} em{" "}
                  {dataBr(dados.atualizacao!)}
                </small>
                <ChevronDown />
              </summary>
              <dl className="grid grid-cols-2 gap-4">
                {resumo(a).map(([campo, v]) => (
                  <div key={campo}>
                    <dt>
                      <small>{campo}</small>
                    </dt>
                    <dd className="serif whitespace-pre-wrap wrap-anywhere">
                      {v}
                    </dd>
                  </div>
                ))}
              </dl>
              <button className="contorno mt-5" onClick={() => abrir(true)}>
                {a.rascunho ? "Continuar anamnese" : "Editar anamnese"}
              </button>
            </details>
          ) : (
            <div className="painel par">
              <p>Nenhuma anamnese preenchida.</p>
              <button className="link" onClick={() => abrir(true)}>
                <BookOpen />
                Preencher anamnese
              </button>
            </div>
          )}
          <header className="secao">
            <h2>Registros de sessão</h2>
            <div className="acoes">
              <button
                className="link"
                disabled={ocupado || (!a && !dados.registros.length)}
                onClick={() => {
                  if (
                    confirm(
                      "O PDF contém dados sigilosos e ficará fora do banco criptografado. Guarde em local protegido. Exportar?",
                    )
                  )
                    void executar(async () => {
                      const { exportar } = await import("../prontuario/pdf");
                      avisar(
                        (await exportar(p, dados))
                          ? "PDF exportado."
                          : "Exportação cancelada.",
                      );
                    });
                }}
              >
                <FileDown />
                Exportar PDF
              </button>
              <Novo texto="Novo registro" abrir={() => editar("novo")} />
            </div>
          </header>
          <Erro texto={erro} />
          <p role="status">{retorno}</p>
          {excluido && (
            <p>
              Registro excluído.{" "}
              <button
                className="link"
                disabled={ocupado}
                onClick={() =>
                  void executar(async () => {
                    await desfazer(id, excluido);
                    guardar(undefined);
                    recarregar();
                    avisar("Registro restaurado.");
                  })
                }
              >
                Desfazer
              </button>
            </p>
          )}
          {!dados.registros.length && (
            <p>Selecione Novo registro para anotar o atendimento.</p>
          )}
          {dados.registros.map((r) => (
            <article className="registro" key={r.id}>
              <time>
                {dataBr(r.data)}
                {r.editado_em && <small className="block">Editado</small>}
              </time>
              <div className="min-w-0 wrap-anywhere">
                <h3 className="serif">{r.demanda}</h3>
                <small>
                  {r.chegou && "Chegou " + r.chegou}
                  {r.humor && " Humor " + r.humor}
                  {(r.chegou || r.humor) && r.saiu && <ArrowRight />}
                  {r.saiu && "Saiu " + r.saiu}
                </small>
                <p className="serif whitespace-pre-wrap">{r.anotacoes}</p>
              </div>
              <div className="acoes">
                <button className="link" onClick={() => editar(r)}>
                  <Pencil />
                  Editar
                </button>
                <button
                  title="Excluir registro"
                  aria-label="Excluir registro"
                  disabled={ocupado}
                  onClick={() => {
                    if (confirm("Excluir este registro de sessão?"))
                      void executar(async () => {
                        await excluirRegistro(id, r.id);
                        guardar(r);
                        recarregar();
                        avisar("");
                      });
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            </article>
          ))}
          {anamnese && (
            <EditorAnamnese
              p={p}
              inicial={a}
              fechar={() => {
                abrir(false);
                recarregar();
              }}
            />
          )}
          {registro && (
            <EditorRegistro
              paciente={id}
              dados={dados}
              editar={typeof registro === "object" ? registro : undefined}
              sessao={registro === "vinculado" ? sessao : undefined}
              fechar={() => editar(null)}
              salvo={() => {
                editar(null);
                avisar("Registro salvo.");
                recarregar();
              }}
            />
          )}
        </>
      )}
    </>
  );
}
