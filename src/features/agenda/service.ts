import { z } from "zod";
import { dia, dataBr } from "@/shared/datas";
import * as repo from "./repository";
import { formas, origens } from "@/features/dinheiro/schema";
import {
  calcularConvenio,
  convenioDoPaciente,
} from "@/features/convenios/service";
import type { Sessao } from "./repository";
const id = z.int().positive();
const entrada = z.object({
  paciente: id,
  data: z.iso.date(),
  inicio: z.int().min(0).max(1439),
  duracao: z.int().min(5).max(480),
  valor: z.int().min(0).max(999999999).nullable(),
  observacoes: z.string().trim().max(2000),
});
const pagamento = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("Pago"),
    data: z.iso.date(),
    conta: id,
    forma: z.enum(formas),
    origem: z.enum(origens),
  }),
  z.object({ status: z.literal("Pendente"), data: z.iso.date().nullable() }),
]);
type Entrada = z.infer<typeof entrada>;
type Pagamento = z.infer<typeof pagamento>;
const { comando: sql, gravar } = repo;
const carimbo = "atualizado_em=datetime('now','localtime')";
export const opcoes = async () => ({
  pacientes: await repo.pacientes(),
  contas: await repo.contas(),
});
export const listar = (inicio: string, fim: string) =>
  repo.sessoes(z.iso.date().parse(inicio), z.iso.date().parse(fim));
export const pendentes = repo.semRegistro;
export const semConclusao = (hoje: string) =>
  repo.semConclusao(z.iso.date().parse(hoje));
export function minutos(texto: string) {
  const hora = z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .parse(texto);
  return +hora.slice(0, 2) * 60 + Number(hora.slice(3));
}
export function conflito(a: Entrada, b: Entrada) {
  const deslocamento =
    a.data === b.data
      ? 0
      : b.data === dia(a.data, 1)
        ? 1440
        : b.data === dia(a.data, -1)
          ? -1440
          : Infinity;
  return (
    a.inicio < b.inicio + deslocamento + b.duracao &&
    b.inicio + deslocamento < a.inicio + a.duracao
  );
}
async function validar(lote: Entrada[], ignorar: number[] = []) {
  const datas = lote.map((s) => s.data).sort();
  if (!datas.length) return;
  const outras = await repo.sessoes(
    dia(datas[0], -1),
    dia(datas[datas.length - 1], 1),
  );
  for (const [i, s] of lote.entries()) {
    if (
      outras.some(
        (o) =>
          !ignorar.includes(o.id) && o.status !== "Cancelada" && conflito(s, o),
      ) ||
      lote.slice(0, i).some((o) => conflito(s, o))
    )
      throw Error(
        "Já existe uma sessão nesse horário em " +
          dataBr(s.data) +
          ". Escolha outro horário.",
      );
  }
}
function cobrar(valor: number | null) {
  if (!valor || valor <= 0)
    throw Error("Informe um valor maior que zero para cobrar a sessão.");
}
export async function obter(chave: number) {
  const s = await repo.sessao(id.parse(chave));
  if (!s) throw Error("Sessão indisponível. Atualize a agenda.");
  return s;
}
export async function agendar(campos: Entrada, frequencia = 0) {
  const dados = entrada.parse(campos);
  const p = (await repo.pacientes()).find((p) => p.id === dados.paciente);
  if (!p) throw Error("Escolha um paciente ativo.");
  const passo = z
    .union([z.literal(0), z.literal(7), z.literal(14)])
    .parse(frequencia);
  const convenio = convenioDoPaciente(p);
  const valor = convenio
    ? calcularConvenio(convenio, dados.duracao).valor
    : (dados.valor ?? p.valor_sessao);
  const lote = Array.from({ length: passo ? 84 / passo : 1 }, (_, i) => ({
    ...dados,
    data: dia(dados.data, i * passo),
    valor,
  }));
  await validar(lote);
  const comandos = [];
  if (passo)
    comandos.push(
      sql(
        "INSERT INTO series(paciente,dia_semana,inicio,duracao,frequencia,primeira,ultima) VALUES (?,?,?,?,?,?,?)",
        dados.paciente,
        new Date(dados.data + "T12:00").getDay(),
        dados.inicio,
        dados.duracao,
        passo,
        dados.data,
        lote[lote.length - 1].data,
      ),
    );
  for (const s of lote)
    comandos.push(
      sql(
        "INSERT INTO sessoes(paciente,data,inicio,duracao,valor,observacoes,serie) VALUES(?,?,?,?,?,?, " +
          (passo ? "(SELECT max(id) FROM series)" : "NULL") +
          ")",
        s.paciente,
        s.data,
        s.inicio,
        s.duracao,
        s.valor,
        s.observacoes,
      ),
    );
  await gravar(comandos);
}
const descricao = (s: Entrada) => "Sessão de " + dataBr(s.data);
export async function editar(
  chave: number,
  campos: Entrada,
  seguintes = false,
) {
  const s = await obter(chave),
    dados = entrada.parse(campos);
  const convenio = convenioDoPaciente(await repo.paciente(dados.paciente));
  if (convenio) dados.valor = calcularConvenio(convenio, dados.duracao).valor;
  const alvos = [s, ...(s.serie && seguintes ? await repo.proximas(s) : [])];
  const lote = alvos.map((item) => {
    const intervalo = Math.round(
      (Date.parse(item.data) - Date.parse(s.data)) / 86400000,
    );
    return { ...dados, data: dia(dados.data, intervalo) };
  });
  await validar(
    lote.filter((_, i) => alvos[i].status !== "Cancelada"),
    alvos.map((a) => a.id),
  );
  const comandos = [];
  for (const [i, a] of alvos.entries()) {
    const d = lote[i];
    if (a.registro && d.paciente !== a.paciente)
      throw Error("Esta sessão já tem registro. Mantenha o paciente original.");
    if (
      a.pagamento === "Pago" &&
      (d.paciente !== a.paciente || d.valor !== a.valor || d.data !== a.data)
    )
      throw Error(
        "Sessão paga. Estorne o pagamento antes de alterar paciente, data ou valor.",
      );
    if (a.pagamento === "Pendente") {
      cobrar(d.valor);
      comandos.push(
        sql(
          "UPDATE lancamentos SET paciente=?,valor=?,competencia=?,descricao=?," +
            carimbo +
            " WHERE sessao=? AND status='Pendente'",
          d.paciente,
          d.valor,
          d.data,
          descricao(d),
          a.id,
        ),
      );
    }
    comandos.push(
      sql(
        "UPDATE sessoes SET paciente=?,data=?,inicio=?,duracao=?,valor=?,observacoes=?," +
          carimbo +
          " WHERE id=?",
        d.paciente,
        d.data,
        d.inicio,
        d.duracao,
        d.valor,
        d.observacoes,
        a.id,
      ),
    );
  }
  // The record always carries the date of its session.
  for (const [i, a] of alvos.entries())
    if (a.registro && lote[i].data !== a.data)
      comandos.push(
        sql(
          `UPDATE registros_sessao SET data=?,${carimbo} WHERE id=?`,
          lote[i].data,
          a.registro,
        ),
      );
  if (s.serie && seguintes)
    comandos.push(
      sql(
        "UPDATE series SET paciente=?,dia_semana=?,inicio=?,duracao=?,ultima=?," +
          carimbo +
          " WHERE id=?",
        dados.paciente,
        new Date(dados.data + "T12:00").getDay(),
        dados.inicio,
        dados.duracao,
        lote[lote.length - 1].data,
        s.serie,
      ),
    );
  await gravar(comandos);
}
export async function concluir(
  chave: number,
  valor: number | null,
  recebimento: Pagamento | null,
  falta = false,
) {
  const s = await obter(chave);
  if (s.status !== "Agendada")
    throw Error("Apenas sessões agendadas podem ser concluídas.");
  await validar([s], [s.id]);
  const convenio = convenioDoPaciente(await repo.paciente(s.paciente));
  const recebimentoFinal = convenio
    ? falta && !recebimento
      ? null
      : { status: "Pendente" as const, data: null }
    : recebimento;
  const valorFinal = convenio
    ? falta && !recebimentoFinal
      ? null
      : calcularConvenio(convenio, s.duracao).valor
    : valor;
  const dados = entrada.parse({ ...s, valor: valorFinal });
  const comandos = [
    sql(
      "UPDATE sessoes SET status=?, valor=?," + carimbo + " WHERE id=?",
      falta ? "Falta" : "Realizada",
      valorFinal,
      s.id,
    ),
  ];
  if (recebimentoFinal || !falta) {
    cobrar(valorFinal);
    if (!recebimentoFinal) throw Error("Escolha como receber.");
    const p = pagamento.parse(recebimentoFinal);
    const pago = p.status === "Pago" ? p : null;
    comandos.push(
      sql(
        `INSERT INTO lancamentos(natureza,categoria,paciente,sessao,descricao,valor,competencia,status,conta,vencimento,pago_em,forma,recebido_como,convenio_id) VALUES('Receita',1,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(sessao) DO UPDATE SET paciente=excluded.paciente,descricao=excluded.descricao,valor=excluded.valor,competencia=excluded.competencia,status=excluded.status,conta=excluded.conta,vencimento=excluded.vencimento,pago_em=excluded.pago_em,forma=excluded.forma,recebido_como=excluded.recebido_como,convenio_id=excluded.convenio_id,documento_emitido=0,${carimbo}`,
        s.paciente,
        chave,
        descricao(dados),
        valorFinal,
        s.data,
        p.status,
        pago?.conta ?? null,
        pago ? null : p.data,
        pago?.data ?? null,
        pago?.forma ?? null,
        pago?.origem ?? null,
        convenio?.id ?? null,
      ),
    );
  }
  await gravar(comandos);
}
export async function mudarStatus(
  chave: number,
  acao: "Agendada" | "Cancelada" | "Excluir",
  estornar = false,
) {
  const s = await obter(chave);
  z.enum(["Agendada", "Cancelada", "Excluir"]).parse(acao);
  if (s.pagamento === "Pago" && !estornar)
    throw Error("Confirme o estorno do pagamento para continuar.");
  if (acao === "Agendada") await validar([s], [chave]);
  await gravar([
    sql(
      "UPDATE lancamentos SET status='Cancelado',pago_em=NULL,recebido_como=NULL,documento_emitido=0," +
        carimbo +
        " WHERE sessao=?",
      chave,
    ),
    acao === "Excluir"
      ? sql("DELETE FROM sessoes WHERE id=?", chave)
      : sql(
          "UPDATE sessoes SET status=?," + carimbo + " WHERE id=?",
          acao,
          chave,
        ),
  ]);
}
export function proxima(lista: Sessao[], agora: number) {
  return lista.find(
    (s) => s.status === "Agendada" && s.inicio + s.duracao > agora,
  );
}
