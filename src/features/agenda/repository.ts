import { consultar, executarTransacao, type Comando } from "@/shared/db";
export type Paciente = {
  id: number;
  nome: string;
  tipo: string;
  valor_sessao: number | null;
  convenio_id: number | null;
  convenio_nome: string | null;
  convenio_valor_sessao: number | null;
  convenio_duracao_sessao: number | null;
  convenio_prazo_dias: number | null;
  risco: number | null;
  arquivado_em: string | null;
};
export type Sessao = {
  id: number;
  paciente: number;
  serie: number | null;
  nome: string;
  risco: number | null;
  data: string;
  inicio: number;
  duracao: number;
  valor: number | null;
  observacoes: string;
  status: "Agendada" | "Realizada" | "Cancelada" | "Falta";
  pagamento: "Pendente" | "Pago" | "Cancelado" | null;
  registro: number | null;
};
export type Conta = { id: number; nome: string; tipo: string };
const selecao = `SELECT s.*,coalesce(nullif(p.nome_social,''),p.nome) nome,a.risco,l.status pagamento,r.id registro FROM sessoes s JOIN pacientes p ON s.paciente=p.id LEFT JOIN risco_atual a ON a.paciente=p.id LEFT JOIN registros_sessao r ON r.sessao=s.id LEFT JOIN lancamentos l ON l.sessao=s.id`;
export const sessoes = (inicio: string, fim: string) =>
  consultar<Sessao>(
    selecao + " WHERE s.data BETWEEN ? AND ? ORDER BY s.data,s.inicio",
    [inicio, fim],
  );
export const semRegistro = () =>
  consultar<Sessao>(
    selecao +
      " WHERE s.status='Realizada' AND r.id IS NULL AND p.arquivado_em IS NULL ORDER BY s.data DESC,s.inicio DESC",
  );
export const semConclusao = (hoje: string) =>
  consultar<Sessao>(
    selecao +
      " WHERE s.status='Agendada' AND s.data<? AND p.arquivado_em IS NULL ORDER BY s.data DESC,s.inicio DESC",
    [hoje],
  );
export const sessao = (id: number) =>
  consultar<Sessao>(selecao + " WHERE s.id=?", [id]).then((rows) => rows[0]);
export const proximas = (s: Sessao) =>
  consultar<Sessao>(
    selecao +
      " WHERE s.serie=? AND (s.data,s.inicio)>(?,?) AND s.status='Agendada' ORDER BY s.data,s.inicio",
    [s.serie, s.data, s.inicio],
  );
const selecaoPaciente =
  "SELECT p.id,coalesce(nullif(p.nome_social,''),p.nome) nome,p.tipo,p.valor_sessao,p.convenio_id,c.nome convenio_nome,c.valor_sessao convenio_valor_sessao,c.duracao_sessao convenio_duracao_sessao,c.prazo_dias convenio_prazo_dias,p.arquivado_em,a.risco FROM pacientes p LEFT JOIN convenios c ON c.id=p.convenio_id LEFT JOIN risco_atual a ON a.paciente=p.id";
export const pacientes = () =>
  consultar<Paciente>(
    selecaoPaciente + " WHERE p.arquivado_em IS NULL ORDER BY nome",
  );
export const paciente = (id: number) =>
  consultar<Paciente>(selecaoPaciente + " WHERE p.id=?", [id]).then(
    (linhas) => linhas[0],
  );
export const contas = () =>
  consultar<Conta>("SELECT id,nome,tipo FROM contas ORDER BY nome");
export const comando = (
  sql: string,
  ...params: Comando["params"]
): Comando => ({ sql, params });
export const gravar = (comandos: Comando[]) => executarTransacao(comandos);
