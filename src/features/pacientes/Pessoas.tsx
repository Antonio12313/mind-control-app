import { useState } from "react";
import { Pencil, Phone, Plus, Trash2, TriangleAlert } from "lucide-react";
import { confirmar } from "@/shared/confirmar";
import { local, menorDeIdade } from "@/shared/datas";
import { novoId } from "@/shared/id";
import { Painel } from "@/shared/ui/base";
import { Button } from "@/shared/ui/button";
import {
  CampoCPF,
  CampoTelefone,
  formatarCpf,
  formatarTelefone,
} from "@/shared/ui/campos";
import { Input, Textarea } from "@/shared/ui/form";
import { limparErrosFormulario } from "@/shared/ui/validacao";
import { marcarErroPessoa } from "./erros";
import { Erro, useAcao, useLeitura } from "./interface";
import {
  nomesPapeis,
  papeis,
  type Paciente,
  type Papel,
  type Pessoa,
} from "./schema";
import {
  listarPessoas,
  removerPessoa,
  salvarPessoa,
  salvarSemResponsavel,
} from "./service";

const marcacoes: [Papel | "familiar", string][] = [
  ...nomesPapeis.map((k): [Papel, string] => [k, papeis[k]]),
  ["familiar", "Faz parte da família (aparece na anamnese)"],
];

export function lerPessoa(form: FormData, atual?: Pessoa) {
  const campo = (nome: string) => String(form.get(nome) ?? "");
  return {
    ...atual,
    id: atual?.id ?? novoId(),
    nome: campo("pessoa_nome"),
    parentesco: campo("parentesco"),
    telefone: campo("pessoa_telefone"),
    cpf: campo("pessoa_cpf"),
    ...Object.fromEntries(
      marcacoes.map(([k]) => [k, form.has(k) ? 1 : 0] as const),
    ),
  };
}
export const pessoaPreenchida = (form: FormData) =>
  ["pessoa_nome", "parentesco", "pessoa_telefone", "pessoa_cpf"].some((k) =>
    String(form.get(k) ?? "").trim(),
  ) || marcacoes.some(([k]) => form.has(k));

export function CamposPessoa({
  pessoa,
  obrigatorio = false,
}: {
  pessoa?: Pessoa;
  obrigatorio?: boolean;
}) {
  return (
    <>
      <label>
        Nome
        <Input
          name="pessoa_nome"
          required={obrigatorio}
          maxLength={255}
          defaultValue={pessoa?.nome}
          autoComplete="off"
        />
      </label>
      <label>
        Parentesco ou relação
        <Input
          name="parentesco"
          maxLength={255}
          placeholder="Mãe, irmão, amiga…"
          defaultValue={pessoa?.parentesco}
          autoComplete="off"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label>
          Telefone
          <CampoTelefone nome="pessoa_telefone" inicial={pessoa?.telefone} />
        </label>
        <label>
          CPF
          <CampoCPF nome="pessoa_cpf" inicial={pessoa?.cpf} />
        </label>
      </div>
      <fieldset className="pessoa-papeis">
        <legend>Esta pessoa é</legend>
        {marcacoes.map(([k, rotulo]) => (
          <label key={k}>
            <input type="checkbox" name={k} defaultChecked={!!pessoa?.[k]} />
            {rotulo}
          </label>
        ))}
      </fieldset>
    </>
  );
}

export function CampoSemResponsavel({ inicial }: { inicial?: string | null }) {
  return (
    <label>
      Motivo de atender sem responsável (opcional)
      <Textarea
        name="sem_responsavel"
        rows={3}
        maxLength={1000}
        defaultValue={inicial ?? ""}
        placeholder="Motivo e providência tomada. Ex.: vem sozinha, Conselho Tutelar comunicado em 10/12."
      />
    </label>
  );
}

function EditorSemResponsavel({
  p,
  fechar,
  salvo,
}: {
  p: Paciente;
  fechar: () => void;
  salvo: () => void;
}) {
  const [sujo, definirSujo] = useState(false);
  const { erro, ocupado, executar } = useAcao();
  return (
    <Painel
      titulo="Atendimento sem responsável"
      fechar={async () => {
        if (!sujo || (await confirmar("Descartar as alterações?"))) fechar();
      }}
    >
      <form
        onChange={() => definirSujo(true)}
        onSubmit={(e) => {
          e.preventDefault();
          const texto = new FormData(e.currentTarget).get("sem_responsavel");
          void executar(async () => {
            await salvarSemResponsavel(p.id, texto);
            salvo();
          });
        }}
      >
        <CampoSemResponsavel inicial={p.sem_responsavel} />
        <Erro texto={erro} />
        <Button className="primario" disabled={ocupado}>
          {ocupado ? "Salvando…" : "Salvar"}
        </Button>
      </form>
    </Painel>
  );
}

function EditorPessoa({
  paciente,
  pessoa,
  fechar,
  salvo,
}: {
  paciente: number;
  pessoa?: Pessoa;
  fechar: () => void;
  salvo: () => void;
}) {
  const [sujo, definirSujo] = useState(false);
  const { erro, ocupado, executar } = useAcao();
  return (
    <Painel
      titulo={pessoa ? "Editar pessoa" : "Adicionar pessoa"}
      fechar={async () => {
        if (!sujo || (await confirmar("Descartar as alterações?"))) fechar();
      }}
    >
      <form
        autoComplete="off"
        onChange={() => definirSujo(true)}
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          limparErrosFormulario(form);
          const dados = lerPessoa(new FormData(form), pessoa);
          void executar(async () => {
            try {
              await salvarPessoa(paciente, dados);
            } catch (erro) {
              if (marcarErroPessoa(form, erro)) return;
              throw erro;
            }
            salvo();
          });
        }}
      >
        <CamposPessoa pessoa={pessoa} obrigatorio />
        <Erro texto={erro} />
        <Button className="primario" disabled={ocupado}>
          {ocupado ? "Salvando…" : "Salvar"}
        </Button>
      </form>
    </Painel>
  );
}

export function PessoasPaciente({
  p,
  atualizar,
}: {
  p: Paciente;
  atualizar: () => void;
}) {
  const { valor, estado, recarregar: reler } = useLeitura(listarPessoas, p.id);
  // The anamnesis edits the same people, so the whole record must be refreshed.
  function recarregar() {
    reler();
    atualizar();
  }
  const [edicao, editar] = useState<Pessoa | "nova">();
  const [motivo, anotar] = useState(false);
  const { erro, ocupado, executar } = useAcao();
  if (!valor) return estado;
  const pessoas = valor.filter((v) => v.nome.trim());
  const semResponsavel =
    menorDeIdade(p.nascimento, local()) &&
    !pessoas.some((v) => v.responsavel_legal);
  return (
    <>
      <header className="secao">
        <h2>Pessoas do paciente</h2>
        <Button className="contorno" onClick={() => editar("nova")}>
          <Plus />
          Adicionar pessoa
        </Button>
      </header>
      {p.sem_responsavel ? (
        <div className="painel sem-responsavel">
          <div className="min-w-0 wrap-anywhere">
            <h3>Atendimento sem responsável</h3>
            <p className="whitespace-pre-wrap">{p.sem_responsavel}</p>
          </div>
          <Button className="link" onClick={() => anotar(true)}>
            <Pencil />
            Editar
          </Button>
        </div>
      ) : (
        semResponsavel && (
          <div className="painel sem-responsavel">
            <p className="alerta">
              <TriangleAlert />
              Paciente menor de idade sem responsável legal informado.
            </p>
            <Button className="contorno" onClick={() => anotar(true)}>
              <Pencil />
              Anotar motivo
            </Button>
          </div>
        )
      )}
      <Erro texto={erro} />
      {!pessoas.length ? (
        <p>Família, responsáveis e contato de emergência aparecem aqui.</p>
      ) : (
        <div className="painel pessoas">
          {pessoas.map((v) => {
            const temPapel = nomesPapeis.some((k) => v[k]);
            return (
              <article key={v.id} className="pessoa">
                <div className="min-w-0">
                  <h3 className="serif wrap-anywhere">
                    {v.nome}
                    {v.parentesco && <small> · {v.parentesco}</small>}
                  </h3>
                  <p>
                    {v.telefone && (
                      <span>
                        <Phone aria-hidden="true" />
                        {formatarTelefone(v.telefone)}
                      </span>
                    )}
                    {v.cpf && <span>CPF {formatarCpf(v.cpf)}</span>}
                  </p>
                  <div className="pessoa-etiquetas">
                    {nomesPapeis
                      .filter((k) => v[k])
                      .map((k) => (
                        <span className="etiqueta-convenio" key={k}>
                          {papeis[k]}
                        </span>
                      ))}
                    {!!v.familiar && (
                      <span className="etiqueta-convenio">Família</span>
                    )}
                  </div>
                </div>
                <div className="acoes">
                  <Button className="link" onClick={() => editar(v)}>
                    <Pencil />
                    Editar
                  </Button>
                  {(temPapel || !v.familiar) && (
                    <Button
                      className="ficha-excluir"
                      title="Remover pessoa"
                      aria-label={`Remover ${v.nome}`}
                      disabled={ocupado}
                      onClick={() =>
                        void executar(async () => {
                          if (
                            !(await confirmar(
                              v.familiar
                                ? `${v.nome} deixará de ser responsável ou contato, mas continuará na aba Família da anamnese. Confirmar?`
                                : `Remover ${v.nome} deste paciente?`,
                            ))
                          )
                            return;
                          await removerPessoa(p.id, v.id);
                          recarregar();
                        })
                      }
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {motivo && (
        <EditorSemResponsavel
          p={p}
          fechar={() => anotar(false)}
          salvo={() => {
            anotar(false);
            atualizar();
          }}
        />
      )}
      {edicao && (
        <EditorPessoa
          paciente={p.id}
          pessoa={edicao === "nova" ? undefined : edicao}
          fechar={() => editar(undefined)}
          salvo={() => {
            editar(undefined);
            recarregar();
          }}
        />
      )}
    </>
  );
}
