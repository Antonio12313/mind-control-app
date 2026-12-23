import { Button } from "@/shared/ui/button";
import { useEffect, useState } from "react";
import { Painel } from "@/shared/ui/base";
import { CampoData } from "@/shared/ui/CampoData";
import { Select } from "@/shared/ui/select";
import { Input, Textarea } from "@/shared/ui/form";
import {
  CampoCPF,
  CampoMoeda,
  CampoTelefone,
  formatarCpf,
  formatarTelefone,
} from "@/shared/ui/campos";
import { confirmar } from "@/shared/confirmar";
import { dataBr, local, menorDeIdade } from "@/shared/datas";
import {
  limparErrosFormulario,
  marcarErroCampo,
  marcarErroZod,
} from "@/shared/ui/validacao";
import { reais } from "@/shared/format";
import { listarConvenios } from "../convenios/service";
import type { Convenio } from "../convenios/schema";
import {
  arquivar,
  excluirPaciente,
  salvarPaciente,
  validarPessoa,
} from "./service";
import { Erro, useAcao } from "./interface";
import { Aviso, type Paciente } from "./schema";
import { marcarErroPessoa } from "./erros";
import {
  CampoSemResponsavel,
  CamposPessoa,
  lerPessoa,
  pessoaPreenchida,
  PessoasPaciente,
} from "./Pessoas";

const campos = {
  nome: "Nome completo",
  nome_social: "Nome social",
  cpf: "CPF",
  nascimento: "Nascimento",
  telefone: "Telefone",
  email: "E-mail",
  endereco: "Endereço",
  tipo: "Tipo",
  convenio_nome: "Convênio",
  valor_sessao: "Valor da sessão",
  observacoes: "Observações",
};
export function EditorPaciente({
  p,
  fechar,
  salvo,
}: {
  p?: Paciente;
  fechar: () => void;
  salvo: () => void;
}) {
  const [tipo, alterar] = useState(p?.tipo ?? "Particular"),
    [data, definir] = useState(p?.nascimento ?? ""),
    [convenioId, definirConvenio] = useState(
      p?.convenio_id ? String(p.convenio_id) : "",
    ),
    [convenios, definirConvenios] = useState<Convenio[] | null>(null),
    [sujo, definirSujo] = useState(false);
  const { erro, ocupado, executar } = useAcao();
  const menor = menorDeIdade(data, local());
  // Opens by itself for minors until the user decides otherwise.
  const [escolha, incluirPessoa] = useState<boolean>();
  const comPessoa = escolha ?? menor;
  useEffect(() => {
    let ativo = true;
    listarConvenios().then(
      (lista) => {
        if (ativo) definirConvenios(lista);
      },
      () => {
        if (ativo) definirConvenios([]);
      },
    );
    return () => {
      ativo = false;
    };
  }, []);
  const conveniosDisponiveis = (convenios ?? []).filter(
    (c) => c.ativo === 1 || String(c.id) === convenioId,
  );
  const convenioSelecionado = convenios?.find(
    (c) => String(c.id) === convenioId,
  );
  async function fecharCadastro() {
    if (sujo && !(await confirmar("Descartar as alterações deste cadastro?")))
      return;
    fechar();
  }
  const texto = (
    chave: "nome" | "nome_social" | "email" | "endereco",
    extra?: { required?: boolean; autoFocus?: boolean },
  ) => (
    <label>
      {campos[chave]}
      <Input
        name={chave}
        required={extra?.required}
        type={chave === "email" ? "email" : "text"}
        autoFocus={extra?.autoFocus}
        maxLength={255}
        defaultValue={p?.[chave] ?? ""}
        autoComplete="off"
      />
    </label>
  );
  return (
    <Painel
      titulo={p ? "Editar paciente" : "Novo paciente"}
      fechar={fecharCadastro}
    >
      <form
        autoComplete="off"
        onChange={() => definirSujo(true)}
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          limparErrosFormulario(form);
          const campos = new FormData(form);
          const dados = Object.fromEntries(campos);
          const pessoa =
            !p && pessoaPreenchida(campos) ? lerPessoa(campos) : undefined;
          void executar(async () => {
            try {
              if (pessoa) validarPessoa(pessoa);
            } catch (erro) {
              if (marcarErroPessoa(form, erro)) return;
              throw erro;
            }
            try {
              await salvarPaciente(
                { ...dados, nascimento: data },
                p?.id,
                pessoa,
                dados.sem_responsavel,
              );
            } catch (erro) {
              if (
                erro instanceof Aviso &&
                erro.message.includes("CPF") &&
                marcarErroCampo(
                  form.querySelector('[name="cpf"]'),
                  erro.message,
                )
              )
                return;
              if (marcarErroZod(form, erro)) return;
              throw erro;
            }
            definirSujo(false);
            salvo();
          });
        }}
      >
        {texto("nome", { required: true, autoFocus: true })}
        {texto("nome_social")}
        <div className="grid grid-cols-2 gap-3">
          <label>
            {campos.cpf}
            <CampoCPF nome="cpf" inicial={p?.cpf} />
          </label>
          <label>
            Nascimento
            <CampoData name="nascimento" value={data} onChange={definir} />
          </label>
          <label>
            {campos.telefone}
            <CampoTelefone nome="telefone" inicial={p?.telefone} />
          </label>
          {texto("email")}
        </div>
        {texto("endereco")}
        <h3>Atendimento</h3>
        <div className="grid grid-cols-2 gap-3">
          <label>
            Tipo
            <Select
              nome="tipo"
              valor={tipo}
              aoMudar={(v) => {
                alterar(v === "Particular" ? "Particular" : "Convênio");
                definirSujo(true);
              }}
              opcoes={["Particular", "Convênio"]}
              rotuloAcessivel="Tipo"
            />
          </label>
          {tipo === "Convênio" ? (
            <label>
              Convênio
              <Select
                nome="convenio_id"
                rotuloAcessivel="Convênio"
                obrigatorio
                valor={convenioId}
                aoMudar={(v) => {
                  definirConvenio(v);
                  definirSujo(true);
                }}
                placeholder="Escolha o convênio"
                opcoes={[
                  { valor: "", rotulo: "Escolha o convênio" },
                  ...conveniosDisponiveis.map((c) => ({
                    valor: String(c.id),
                    rotulo: c.ativo ? c.nome : `${c.nome} (inativo)`,
                  })),
                ]}
              />
            </label>
          ) : (
            <CampoMoeda
              nome="valor_sessao"
              rotulo="Valor da sessão (R$)"
              inicial={p?.valor_sessao}
              required={false}
            />
          )}
        </div>
        {tipo === "Convênio" &&
          (convenios && !conveniosDisponiveis.length ? (
            <p role="alert" className="alerta">
              Nenhum convênio cadastrado. Feche esta janela e cadastre em
              Convênios.
            </p>
          ) : convenioSelecionado ? (
            <p className="convenio-resumo">
              {reais(convenioSelecionado.valor_sessao)} por sessão de{" "}
              {convenioSelecionado.duracao_sessao} min ·{" "}
              {convenioSelecionado.prazo_dias == null
                ? "sem prazo definido"
                : `prazo de ${convenioSelecionado.prazo_dias} dias`}
            </p>
          ) : null)}
        {!p && (
          <section className="opcional">
            <label className="opcional-marcar">
              <input
                type="checkbox"
                checked={comPessoa}
                aria-expanded={comPessoa}
                aria-controls="campos-pessoa"
                onChange={(e) => incluirPessoa(e.target.checked)}
              />
              <span>
                Adicionar responsável ou contato de emergência
                <small>
                  {menor
                    ? "Se houver, informe o responsável legal. Dá para salvar sem."
                    : "Opcional. Pai, mãe, quem paga as sessões ou quem avisar em uma emergência."}
                </small>
              </span>
            </label>
            {/* Disabled fields are not submitted, but keep what was typed. */}
            <fieldset
              id="campos-pessoa"
              className="opcional-campos"
              hidden={!comPessoa}
              disabled={!comPessoa}
            >
              <CamposPessoa obrigatorio={escolha === true} />
            </fieldset>
            {menor && !comPessoa && (
              <div className="opcional-campos">
                <CampoSemResponsavel />
              </div>
            )}
          </section>
        )}
        <label>
          Observações
          <Textarea
            name="observacoes"
            rows={3}
            maxLength={2000}
            defaultValue={p?.observacoes ?? ""}
          />
        </label>
        <Erro texto={erro} />
        <Button
          className="primario"
          data-guia="salvar-paciente"
          disabled={ocupado}
        >
          {ocupado ? "Salvando…" : "Salvar"}
        </Button>
      </form>
    </Painel>
  );
}

export function Cadastro({
  p,
  voltar,
  atualizar,
}: {
  p: Paciente;
  voltar: () => void;
  atualizar: () => void;
}) {
  const [editar, mostrar] = useState(false);
  const { erro, ocupado, executar } = useAcao();
  const valores = {
    ...p,
    nascimento: p.nascimento && dataBr(p.nascimento),
    cpf: p.cpf ? formatarCpf(p.cpf) : null,
    telefone: p.telefone ? formatarTelefone(p.telefone) : null,
    valor_sessao: p.valor_sessao === null ? null : reais(p.valor_sessao),
  };
  return (
    <>
      <header className="secao">
        <h2>Dados cadastrais</h2>
        <Button className="contorno" onClick={() => mostrar(true)}>
          Editar paciente
        </Button>
      </header>
      <dl className="painel grid grid-cols-2 gap-4">
        {(Object.keys(campos) as (keyof typeof campos)[])
          .filter((k) => valores[k] != null)
          .map((k) => (
            <div key={k}>
              <dt>
                <small>{campos[k]}</small>
              </dt>
              <dd className="whitespace-pre-wrap wrap-anywhere">
                {valores[k]}
              </dd>
            </div>
          ))}
      </dl>
      <PessoasPaciente p={p} atualizar={atualizar} />
      <div className="acoes mt-6">
        <Button
          className="contorno"
          disabled={ocupado}
          onClick={async () => {
            if (
              p.arquivado_em ||
              (await confirmar(
                "Arquivar o cadastro e preservar todo o histórico?",
              ))
            )
              void executar(async () => {
                await arquivar(p.id, !p.arquivado_em);
                voltar();
              });
          }}
        >
          {p.arquivado_em ? "Reativar" : "Arquivar"}
        </Button>
        <Button
          disabled={ocupado}
          className="link"
          onClick={async () => {
            if (
              await confirmar(
                "Excluir definitivamente este cadastro sem histórico? Essa ação é irreversível.",
              )
            )
              void executar(async () => {
                await excluirPaciente(p.id);
                voltar();
              });
          }}
        >
          Excluir definitivamente
        </Button>
      </div>
      <Erro texto={erro} />
      {editar && (
        <EditorPaciente
          p={p}
          fechar={() => mostrar(false)}
          salvo={() => {
            mostrar(false);
            atualizar();
          }}
        />
      )}
    </>
  );
}
