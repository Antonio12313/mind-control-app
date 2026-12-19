import { useState } from "react";
import { Painel } from "@/shared/ui/base";
import { CampoData } from "@/shared/ui/CampoData";
import { dataBr } from "@/shared/datas";
import { reais } from "@/shared/format";
import { arquivar, excluirPaciente, salvarPaciente } from "./service";
import { Erro, useAcao } from "./interface";
import type { Paciente } from "./schema";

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
    [data, definir] = useState(p?.nascimento ?? "");
  const { erro, ocupado, executar } = useAcao();
  const campo = (chave: keyof typeof campos) => (
    <label>
      {campos[chave]}
      <input
        name={chave}
        required={chave === "nome" || chave === "convenio_nome"}
        type={chave === "email" ? "email" : "text"}
        autoFocus={chave === "nome"}
        maxLength={chave === "telefone" ? 20 : 255}
        defaultValue={p?.[chave] ?? ""}
      />
    </label>
  );
  return (
    <Painel titulo={p ? "Editar paciente" : "Novo paciente"} fechar={fechar}>
      <form
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          const dados = Object.fromEntries(new FormData(e.currentTarget));
          void executar(async () => {
            await salvarPaciente({ ...dados, nascimento: data }, p?.id);
            salvo();
          });
        }}
      >
        {campo("nome")}
        {campo("nome_social")}
        <div className="grid grid-cols-2 gap-3">
          {campo("cpf")}
          <label>
            Nascimento
            <CampoData value={data} onChange={definir} />
          </label>
          {campo("telefone")}
          {campo("email")}
        </div>
        {campo("endereco")}
        <h3>Atendimento</h3>
        <div className="grid grid-cols-2 gap-3">
          <label>
            Tipo
            <select
              name="tipo"
              value={tipo}
              onChange={(e) =>
                alterar(
                  e.target.value === "Particular" ? "Particular" : "Convênio",
                )
              }
            >
              <option>Particular</option>
              <option>Convênio</option>
            </select>
          </label>
          <label>
            Valor da sessão (R$)
            <input
              inputMode="decimal"
              name="valor_sessao"
              placeholder="0,00"
              defaultValue={
                p?.valor_sessao == null ? "" : reais(p.valor_sessao).slice(3)
              }
            />
          </label>
        </div>
        {tipo === "Convênio" && (
          <div className="grid grid-cols-2 gap-3">
            {campo("convenio_nome")}
            <label>
              Prazo em dias
              <input
                name="prazo_convenio_dias"
                type="number"
                min={0}
                required
                defaultValue={p?.prazo_convenio_dias ?? 90}
              />
            </label>
          </div>
        )}
        <details open={!!(p?.responsavel_nome || p?.responsavel_cpf)}>
          <summary>Responsável pelo pagamento</summary>
          {campo("responsavel_nome")}
          {campo("responsavel_cpf")}
        </details>
        <label>
          Observações
          <textarea
            name="observacoes"
            rows={3}
            maxLength={2000}
            defaultValue={p?.observacoes ?? ""}
          />
        </label>
        <Erro texto={erro} />
        <button className="primario" disabled={ocupado}>
          Salvar
        </button>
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
    prazo_convenio_dias: p.tipo === "Convênio" ? p.prazo_convenio_dias : null,
    valor_sessao: p.valor_sessao === null ? null : reais(p.valor_sessao),
  };
  return (
    <>
      <header className="secao">
        <h2>Dados cadastrais</h2>
        <button className="contorno" onClick={() => mostrar(true)}>
          Editar paciente
        </button>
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
        <button
          className="contorno"
          disabled={ocupado}
          onClick={() => {
            if (
              p.arquivado_em ||
              confirm("Arquivar o cadastro e preservar todo o histórico?")
            )
              void executar(async () => {
                await arquivar(p.id, !p.arquivado_em);
                voltar();
              });
          }}
        >
          {p.arquivado_em ? "Reativar" : "Arquivar"}
        </button>
        <button
          disabled={ocupado}
          className="link"
          onClick={() => {
            if (
              confirm(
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
        </button>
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
