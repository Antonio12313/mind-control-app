import { Button } from "@/shared/ui/button";
import { useState } from "react";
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
import { dataBr } from "@/shared/datas";
import {
  limparErrosFormulario,
  marcarErroCampo,
  marcarErroZod,
} from "@/shared/ui/validacao";
import { reais } from "@/shared/format";
import { arquivar, excluirPaciente, salvarPaciente } from "./service";
import { Erro, useAcao } from "./interface";
import { Aviso, type Paciente } from "./schema";

const campos = {
  nome: "Nome completo",
  nome_social: "Nome social",
  cpf: "CPF",
  nascimento: "Nascimento",
  telefone: "Telefone",
  email: "E-mail",
  endereco: "Endereço",
  tipo: "Tipo",
  convenio_nome: "Nome do convênio",
  prazo_convenio_dias: "Prazo em dias",
  valor_sessao: "Valor da sessão",
  responsavel_nome: "Nome do responsável",
  responsavel_cpf: "CPF do responsável",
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
    [sujo, definirSujo] = useState(false);
  const { erro, ocupado, executar } = useAcao();
  async function fecharCadastro() {
    if (sujo && !(await confirmar("Descartar as alterações deste cadastro?")))
      return;
    fechar();
  }
  const texto = (
    chave:
      | "nome"
      | "nome_social"
      | "email"
      | "endereco"
      | "convenio_nome"
      | "responsavel_nome",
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
          const dados = Object.fromEntries(new FormData(form));
          void executar(async () => {
            try {
              await salvarPaciente({ ...dados, nascimento: data }, p?.id);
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
          <CampoMoeda
            nome="valor_sessao"
            rotulo="Valor da sessão (R$)"
            inicial={p?.valor_sessao}
            required={false}
          />
        </div>
        {tipo === "Convênio" && (
          <div className="grid grid-cols-2 gap-3">
            {texto("convenio_nome", { required: true })}
            <label>
              Prazo em dias
              <Input
                name="prazo_convenio_dias"
                type="number"
                min={0}
                max={3650}
                required
                defaultValue={p?.prazo_convenio_dias ?? 90}
              />
            </label>
          </div>
        )}
        <details open={!!(p?.responsavel_nome || p?.responsavel_cpf)}>
          <summary>Responsável pelo pagamento</summary>
          {texto("responsavel_nome")}
          <label>
            {campos.responsavel_cpf}
            <CampoCPF nome="responsavel_cpf" inicial={p?.responsavel_cpf} />
          </label>
        </details>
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
        <Button className="primario" disabled={ocupado}>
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
    responsavel_cpf: p.responsavel_cpf ? formatarCpf(p.responsavel_cpf) : null,
    prazo_convenio_dias: p.tipo === "Convênio" ? p.prazo_convenio_dias : null,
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
      <div className="acoes">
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
