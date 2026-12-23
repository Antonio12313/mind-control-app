import { consultar, executarTransacao, type Comando } from "@/shared/db";
import type { Dados, Compra } from "./schema";
type Tabela =
  | "lancamentos"
  | "categorias"
  | "contas"
  | "cartoes"
  | "pessoas"
  | "transferencias"
  | "recorrencias"
  | "faturas"
  | "parcelas"
  | "compras";
type Linha = Record<string, string | number | null>;
const agora = "datetime('now','localtime')";
function inserir(tabela: Tabela, dados: Linha): Comando {
  const colunas = Object.keys(dados);
  return {
    sql: `INSERT INTO ${tabela} (${colunas.join(",")}) VALUES (${colunas.map(() => "?").join(",")})`,
    params: Object.values(dados),
  };
}
export function salvar(tabela: Tabela, dados: Linha, id?: number) {
  if (!id) return executarTransacao([inserir(tabela, dados)]);
  const campos = Object.keys(dados)
    .map((k) => k + "=?")
    .join(",");
  return executarTransacao([
    {
      sql: `UPDATE ${tabela} SET ${campos},atualizado_em=${agora} WHERE id=?`,
      params: [...Object.values(dados), id],
    },
  ]);
}
export function apagarFatura(cartao: number, mes: string) {
  return executarTransacao([
    {
      sql: "DELETE FROM faturas WHERE cartao=? AND mes=?",
      params: [cartao, mes],
    },
  ]);
}

export function apagarTransferencia(id: number) {
  return executarTransacao([
    { sql: "DELETE FROM transferencias WHERE id=?", params: [id] },
  ]);
}

export function apagar(id: number) {
  return executarTransacao([
    {
      sql: "DELETE FROM lancamentos WHERE id=? AND sessao IS NULL AND recorrencia IS NULL",
      params: [id],
    },
  ]);
}
export function receber(ids: number[], valores: Linha) {
  return executarTransacao(
    ids.map((id) => ({
      sql: `UPDATE lancamentos SET status='Pago',conta=?,pago_em=?,forma=?,recebido_como=CASE WHEN paciente IS NOT NULL THEN ? ELSE NULL END,documento_emitido=0,atualizado_em=${agora} WHERE id=? AND status='Pendente' AND natureza='Receita'`,
      params: [
        valores.conta,
        valores.pago_em,
        valores.forma,
        valores.recebido_como,
        id,
      ],
    })),
  );
}
export function incluirCompra(
  compra: Compra,
  parcelas: { numero: number; valor: number; mes_fatura: string }[],
) {
  return executarTransacao([
    inserir("compras", compra),
    ...parcelas.map((p) => ({
      sql: "INSERT INTO parcelas(compra,numero,valor,mes_fatura) VALUES ((SELECT max(id) FROM compras),?,?,?)",
      params: [p.numero, p.valor, p.mes_fatura],
    })),
  ]);
}
export async function ler(): Promise<Dados> {
  const [
    contas,
    categorias,
    pacientes,
    lancamentos,
    cartoes,
    pessoas,
    parcelas,
    transferencias,
    fixas,
  ] = await Promise.all([
    consultar<Dados["contas"][number]>("SELECT * FROM contas ORDER BY nome"),
    consultar<Dados["categorias"][number]>(
      "SELECT * FROM categorias ORDER BY id",
    ),
    consultar<Dados["pacientes"][number]>(
      "SELECT id,coalesce(nullif(nome_social,''),nome) nome,cpf,(SELECT r.nome FROM pessoas_paciente r WHERE r.paciente=pacientes.id AND r.responsavel_pagamento=1) responsavel_nome,(SELECT r.cpf FROM pessoas_paciente r WHERE r.paciente=pacientes.id AND r.responsavel_pagamento=1) responsavel_cpf,arquivado_em FROM pacientes ORDER BY nome",
    ),
    consultar<Dados["lancamentos"][number]>(
      "SELECT l.*,c.nome convenio_nome FROM lancamentos l LEFT JOIN convenios c ON c.id=l.convenio_id ORDER BY coalesce(l.vencimento,l.competencia) DESC,l.id DESC",
    ),
    consultar<Dados["cartoes"][number]>("SELECT * FROM cartoes ORDER BY nome"),
    consultar<Dados["pessoas"][number]>("SELECT * FROM pessoas ORDER BY nome"),
    consultar<Dados["parcelas"][number]>(
      `SELECT p.*,c.cartao,c.pessoa,c.categoria,c.descricao,c.numero_parcelas,f.paga_em,f.conta conta_fatura FROM parcelas p JOIN compras c ON c.id=p.compra LEFT JOIN faturas f ON f.cartao=c.cartao AND f.mes=p.mes_fatura ORDER BY p.mes_fatura,p.id`,
    ),
    consultar<Dados["transferencias"][number]>(
      "SELECT * FROM transferencias ORDER BY data DESC",
    ),
    consultar<Dados["fixas"][number]>(
      "SELECT * FROM recorrencias ORDER BY descricao",
    ),
  ]);
  return {
    contas,
    categorias,
    pacientes,
    lancamentos,
    cartoes,
    pessoas,
    parcelas,
    transferencias,
    fixas,
  };
}
export function gerarFixas(periodo: string) {
  return executarTransacao([
    {
      sql: `INSERT INTO lancamentos(descricao,natureza,valor,categoria,conta,competencia,vencimento,recorrencia,mes_recorrencia)
SELECT r.descricao,c.natureza,r.valor,r.categoria,r.conta,
date(?||'-01'),?||'-'||printf('%02d',min(r.dia,CAST(strftime('%d',?||'-01','+1 month','-1 day') AS INTEGER))),r.id,?
FROM recorrencias r JOIN categorias c ON c.id=r.categoria WHERE r.ativa=1 AND r.inicio<=?
ON CONFLICT(recorrencia,mes_recorrencia) DO NOTHING`,
      params: [periodo, periodo, periodo, periodo, periodo],
    },
  ]);
}
