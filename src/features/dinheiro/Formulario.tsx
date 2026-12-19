import { Button } from "@/shared/ui/button";
import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { z } from "zod";
import { CampoData } from "@/shared/ui/CampoData";
import { CampoMoeda } from "@/shared/ui/campos";
import { Painel } from "@/shared/ui/base";
import { Input, Textarea } from "@/shared/ui/form";
import { Select } from "@/shared/ui/select";
import { confirmar } from "@/shared/confirmar";
import { limparErrosFormulario, marcarErroZod } from "@/shared/ui/validacao";
import { dois, local, mes, titulo } from "@/shared/datas";
import { reais } from "@/shared/format";
import {
  formas,
  origens,
  type Dados,
  type Escopo,
  type Lancamento,
} from "./schema";
import { gravar, sugerir, soma, type Acao } from "./service";

type Opcoes = { id: number; nome: string }[];
function paraOpcoes(lista: Opcoes) {
  return lista.map((item) => ({ valor: String(item.id), rotulo: item.nome }));
}
function Data({
  rotulo,
  nome,
  inicial = local(),
  opcional = false,
}: {
  rotulo: string;
  nome: string;
  inicial?: string;
  opcional?: boolean;
}) {
  const [valor, mudar] = useState(inicial);
  return (
    <div>
      <span>{rotulo}</span>
      <CampoData value={valor} onChange={mudar} required={!opcional} />
      <input type="hidden" name={nome} value={valor} />
    </div>
  );
}
function Valor({
  nome = "valor",
  inicial,
  rotulo = "Valor (R$)",
}: {
  nome?: string;
  inicial?: number;
  rotulo?: string;
}) {
  return (
    <CampoMoeda
      nome={nome}
      inicial={inicial}
      rotulo={rotulo}
      permiteNegativo={nome === "saldo_inicial"}
    />
  );
}

function Descricao({ valor }: { valor?: string }) {
  return (
    <label>
      Descrição
      <Input name="descricao" defaultValue={valor} maxLength={255} required />
    </label>
  );
}
function Dia({ nome, rotulo }: { nome: string; rotulo: string }) {
  return (
    <label>
      {rotulo}
      <Input name={nome} type="number" min={1} max={31} required />
    </label>
  );
}
function Conta({
  dados,
  nome = "conta",
  rotulo = "Conta",
  valor,
}: {
  dados: Dados;
  nome?: string;
  rotulo?: string;
  valor?: number;
}) {
  return (
    <label>
      {rotulo}
      <Select
        nome={nome}
        rotuloAcessivel={rotulo}
        obrigatorio
        inicial={valor !== undefined ? String(valor) : ""}
        placeholder="Escolha uma conta"
        opcoes={[
          { valor: "", rotulo: "Escolha uma conta" },
          ...paraOpcoes(dados.contas),
        ]}
      />
    </label>
  );
}
function Categoria({
  dados,
  natureza,
  escopo,
  valor,
}: {
  dados: Dados;
  natureza: string;
  escopo: Escopo;
  valor?: number;
}) {
  const categorias = dados.categorias.filter(
    (c) =>
      c.id === valor ||
      (c.ativa &&
        (!natureza || c.natureza === natureza) &&
        (c.escopo === escopo || escopo === "Tudo")),
  );
  return (
    <label>
      Categoria
      <Select
        nome="categoria"
        rotuloAcessivel="Categoria"
        obrigatorio
        inicial={valor !== undefined ? String(valor) : ""}
        placeholder="Escolha uma categoria"
        opcoes={[
          { valor: "", rotulo: "Escolha uma categoria" },
          ...categorias.map((c) => ({
            valor: String(c.id),
            rotulo:
              c.nome +
              (escopo === "Tudo" ? " · " + c.escopo : "") +
              (!natureza ? " · " + c.natureza : ""),
          })),
        ]}
      />
    </label>
  );
}
function Pagamento({
  d,
  l,
  origem,
  pago,
}: {
  d: Dados;
  l?: Lancamento;
  origem: boolean;
  pago: boolean;
}) {
  const [conta, mudar] = useState(l?.conta ?? 0);
  return (
    <>
      <label>
        Conta
        <Select
          nome="conta"
          rotuloAcessivel="Conta"
          obrigatorio={pago}
          valor={conta ? String(conta) : ""}
          aoMudar={(v) => mudar(Number(v))}
          placeholder="Escolha uma conta"
          opcoes={[
            { valor: "", rotulo: "Escolha uma conta" },
            ...paraOpcoes(d.contas),
          ]}
        />
      </label>
      <label>
        Forma de pagamento
        <Select
          nome="forma"
          rotuloAcessivel="Forma de pagamento"
          obrigatorio={pago && origem}
          inicial={l?.forma ?? ""}
          placeholder="Escolha a forma"
          opcoes={[{ valor: "", rotulo: "Escolha a forma" }, ...formas]}
        />
      </label>
      {pago && (
        <>
          <Data
            nome="pago_em"
            rotulo="Data do pagamento"
            inicial={l?.pago_em ?? local()}
          />
          {origem && (
            <label>
              Recebido como
              <Select
                key={conta}
                nome="recebido_como"
                rotuloAcessivel="Recebido como"
                obrigatorio
                inicial={
                  l?.conta === conta && l.recebido_como
                    ? l.recebido_como
                    : sugerir(d.contas, conta)
                }
                opcoes={[...origens]}
              />
            </label>
          )}
        </>
      )}
    </>
  );
}
function Lancar({
  d,
  l,
  escopo,
  paciente,
  periodo,
}: {
  d: Dados;
  l?: Lancamento;
  escopo: Escopo;
  paciente?: number;
  periodo: string;
}) {
  const [status, mudarStatus] = useState(l?.status ?? "Pendente");
  const [natureza, mudarNatureza] = useState(
    l?.natureza ?? (paciente ? "Receita" : "Despesa"),
  );
  const [p, mudarPaciente] = useState(l?.paciente ?? paciente ?? 0);
  const data = periodo === mes(local()) ? local() : periodo + "-01";
  return (
    <>
      {l?.sessao && (
        <p>Altere o valor, o paciente e a competência pela Agenda.</p>
      )}
      <fieldset disabled={!!l?.sessao} className="grid gap-3">
        <label>
          Natureza
          <Select
            nome="natureza"
            rotuloAcessivel="Natureza"
            valor={natureza}
            aoMudar={(v) => mudarNatureza(v as Lancamento["natureza"])}
            opcoes={["Receita", "Despesa"]}
          />
        </label>
        <Categoria
          key={natureza}
          dados={d}
          natureza={natureza}
          escopo={escopo}
          valor={l?.natureza === natureza ? l.categoria : undefined}
        />
        <Valor inicial={l?.valor} />
        <Data
          nome="competencia"
          rotulo="Competência"
          inicial={l?.competencia ?? data}
        />
        <label>
          Paciente (opcional)
          <Select
            nome="paciente"
            rotuloAcessivel="Paciente (opcional)"
            valor={p ? String(p) : ""}
            aoMudar={(v) => mudarPaciente(Number(v))}
            placeholder="Nenhum"
            opcoes={[
              { valor: "", rotulo: "Nenhum" },
              ...paraOpcoes(
                d.pacientes.filter((i) => !i.arquivado_em || i.id === p),
              ),
            ]}
          />
        </label>
      </fieldset>
      <Descricao valor={l?.descricao} />
      <Data
        nome="vencimento"
        rotulo="Vencimento (opcional)"
        opcional
        inicial={l?.vencimento ?? ""}
      />
      <label>
        Situação
        <Select
          nome="status"
          rotuloAcessivel="Situação"
          valor={status}
          aoMudar={(v) => mudarStatus(v as Lancamento["status"])}
          opcoes={
            l?.sessao ? ["Pendente", "Pago"] : ["Pendente", "Pago", "Cancelado"]
          }
        />
      </label>
      <Pagamento
        d={d}
        l={l}
        origem={natureza === "Receita" && !!p}
        pago={status === "Pago"}
      />
      <label>
        Observações (opcional)
        <Textarea
          name="observacoes"
          rows={3}
          maxLength={2000}
          defaultValue={l?.observacoes ?? ""}
        />
      </label>
    </>
  );
}
type Props = {
  dados: Dados;
  acao: Acao;
  periodo: string;
  escopo: Escopo;
  paciente?: number;
  fechar: () => void;
  salvo: () => void;
};
function Campos({ dados: d, acao, escopo, periodo, paciente }: Props) {
  const id = "id" in acao ? acao.id : undefined;
  const conta = d.contas.find((c) => c.id === id);
  const categoria = d.categorias.find((c) => c.id === id);
  const nome = (v?: string) => (
    <label>
      Nome
      <Input name="nome" maxLength={255} required defaultValue={v} />
    </label>
  );
  switch (acao.tipo) {
    case "Editar conta":
    case "Nova conta":
      return (
        <>
          {nome(conta?.nome)}
          <label>
            Tipo de conta
            <Select
              nome="tipo"
              rotuloAcessivel="Tipo de conta"
              inicial={conta?.tipo ?? "Pessoal"}
              opcoes={["Pessoal", "CNPJ", "Dinheiro"]}
            />
          </label>
          <Valor
            nome="saldo_inicial"
            inicial={conta?.saldo_inicial ?? 0}
            rotulo="Saldo inicial (R$)"
          />
          {conta?.data_saldo === "0001-01-01" ? (
            <>
              <input type="hidden" name="data_saldo" value="0001-01-01" />
              <p>Saldo inicial considerado desde o início do histórico.</p>
            </>
          ) : (
            <>
              <Data
                nome="data_saldo"
                inicial={conta?.data_saldo}
                rotulo="Data do saldo inicial"
              />
              <p>Movimentações a partir dessa data entram no saldo.</p>
            </>
          )}
        </>
      );
    case "Nova categoria":
    case "Editar categoria":
      return (
        <>
          {nome(categoria?.nome)}
          <label>
            Natureza
            <Select
              nome="natureza"
              rotuloAcessivel="Natureza"
              inicial={categoria?.natureza ?? "Despesa"}
              opcoes={["Receita", "Despesa"]}
            />
          </label>
          <label>
            Escopo
            <Select
              nome="escopo"
              rotuloAcessivel="Escopo"
              inicial={categoria?.escopo ?? (escopo === "Tudo" ? "" : escopo)}
              placeholder="Escolha o escopo"
              opcoes={["Consultório", "Pessoal"]}
            />
          </label>
          <label>
            Situação
            <Select
              nome="ativa"
              rotuloAcessivel="Situação"
              inicial={String(categoria?.ativa ?? 1)}
              opcoes={[
                { valor: "1", rotulo: "Ativa" },
                { valor: "0", rotulo: "Inativa" },
              ]}
            />
          </label>
        </>
      );
    case "Nova pessoa":
      return nome();
    case "Novo cartão":
      return (
        <>
          {nome()}
          <Dia nome="dia_fechamento" rotulo="Dia do fechamento" />
          <Dia nome="dia_vencimento" rotulo="Dia do vencimento" />
          <Conta dados={d} rotulo="Conta que paga a fatura" />
        </>
      );
    case "Nova compra":
      return (
        <>
          <label>
            Cartão
            <Select
              nome="cartao"
              rotuloAcessivel="Cartão"
              obrigatorio
              inicial={d.cartoes[0] ? String(d.cartoes[0].id) : ""}
              opcoes={paraOpcoes(d.cartoes)}
            />
          </label>
          <label>
            De quem é a compra?
            <Select
              nome="pessoa"
              rotuloAcessivel="De quem é a compra?"
              inicial=""
              placeholder="Minha"
              opcoes={[
                { valor: "", rotulo: "Minha" },
                ...paraOpcoes(d.pessoas),
              ]}
            />
          </label>
          <Descricao />
          <Data nome="data" rotulo="Data original da compra" />
          <Valor rotulo="Valor total (R$)" nome="valor_total" />
          <Categoria natureza="Despesa" dados={d} escopo={escopo} />
          <label>
            Quantidade de parcelas
            <Input
              type="number"
              min="1"
              max="1200"
              required
              name="numero_parcelas"
              defaultValue="1"
            />
          </label>
          <label>
            Estou na parcela
            <Input
              type="number"
              min="1"
              required
              name="primeira_parcela"
              defaultValue="1"
            />
          </label>
          <p>
            As parcelas anteriores ficam fora desta conta. A data da compra
            define o mês da primeira fatura.
          </p>
        </>
      );
    case "Nova transferência":
      return (
        <>
          <Conta dados={d} nome="conta_origem" rotulo="Da conta" />
          <Conta dados={d} nome="conta_destino" rotulo="Para a conta" />
          <Data nome="data" rotulo="Data" />
          <Valor />
        </>
      );
    case "Nova conta fixa":
      return (
        <>
          <Descricao />
          <Conta dados={d} />
          <Categoria dados={d} natureza="" escopo={escopo} />
          <Valor />
          <Dia nome="dia" rotulo="Dia do vencimento" />
          <p>
            A partir de{" "}
            {titulo(periodo + "-01", { month: "long", year: "numeric" })},
            haverá um lançamento pendente por mês.
          </p>
        </>
      );
    case "Novo lançamento":
    case "Editar lançamento":
      return (
        <Lancar
          d={d}
          escopo={escopo}
          l={d.lancamentos.find((l) => l.id === id)}
          periodo={periodo}
          paciente={paciente}
        />
      );
    case "Recebi": {
      const itens = d.lancamentos.filter((l) => acao.ids.includes(l.id));
      return (
        <>
          <p>
            {itens.length} {itens.length === 1 ? "lançamento" : "lançamentos"} ·{" "}
            {reais(soma(itens))}
          </p>
          <Pagamento d={d} origem={true} pago={true} l={itens[0]} />
        </>
      );
    }
    case "Paguei a fatura":
    case "Me pagou":
      return (
        <>
          <Conta
            dados={d}
            valor={
              acao.tipo === "Paguei a fatura"
                ? d.cartoes.find((c) => c.id === id)?.conta
                : undefined
            }
          />
          <Data nome="data" rotulo="Data do pagamento" />
        </>
      );
  }
}
export function Formulario(props: Props) {
  const { acao, dados, periodo, fechar, salvo } = props;
  const [erro, avisar] = useState(""),
    [salvando, aguardar] = useState(false),
    [sujo, definirSujo] = useState(false);
  async function fecharFormulario() {
    if (sujo && !(await confirmar("Descartar as alterações deste formulário?")))
      return;
    fechar();
  }
  const l =
    acao.tipo === "Editar lançamento"
      ? dados.lancamentos.find((l) => l.id === acao.id)
      : undefined;
  return (
    <Painel titulo={acao.tipo} fechar={fecharFormulario}>
      <form
        onChange={() => definirSujo(true)}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          limparErrosFormulario(form);
          const campos: Record<string, unknown> = {};
          new FormData(form).forEach((v, k) => {
            campos[k] = v;
          });
          if (l?.sessao)
            Object.assign(campos, {
              natureza: l.natureza,
              categoria: l.categoria,
              competencia: l.competencia,
              paciente: l.paciente,
              valor: Math.floor(l.valor / 100) + "," + dois(l.valor % 100),
            });
          if (
            l?.status === "Pago" &&
            campos.status !== "Pago" &&
            !(await confirmar("Confirmar estorno deste pagamento?"))
          )
            return;
          aguardar(true);
          try {
            await gravar(dados, acao, campos, periodo);
            definirSujo(false);
            salvo();
          } catch (err) {
            if (marcarErroZod(form, err)) {
              avisar("");
              aguardar(false);
              return;
            }
            const falha = err instanceof z.ZodError ? err.issues[0] : null;
            avisar(
              falha
                ? falha.code === "custom"
                  ? falha.message
                  : "Confira os campos, valores e datas antes de salvar."
                : err instanceof Error && !err.message.includes("constraint")
                  ? err.message
                  : "Não foi possível salvar. Confira se o nome já existe e tente novamente.",
            );
            aguardar(false);
          }
        }}
      >
        <Campos {...props} />
        {erro && (
          <p role="alert" className="alerta">
            <TriangleAlert />
            {erro}
          </p>
        )}
        <Button className="primario" type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : "Salvar"}
        </Button>
      </form>
    </Painel>
  );
}
