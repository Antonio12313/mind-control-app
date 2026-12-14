import { dia } from "@/shared/datas";
export const hoje = "2026-12-14",
  agora = 590;
export const pacientes = [
  "Marina Costa",
  "Rafael Nunes",
  "Ana Beatriz Lima",
  "Lucas Martins",
  "Clara Rocha",
  "Pedro Alves",
].map((nome, i) => ({
  id: i + 1,
  nome,
  nascimento: "1992-04-18",
  telefone: "(82) 90000-000" + i,
  tipo: i === 1 ? "Convênio" : "Particular",
  risco: i === 2,
}));
export const sessoes = [480, 540, 600, 660, 780, 840].map((inicio, i) => ({
  id: i + 1,
  paciente: i + 1,
  inicio,
  duracao: i === 1 ? 40 : 50,
  status: i < 2 ? "Realizada" : "Agendada",
  pagamento: i === 0 ? "Paga" : i === 1 ? "A receber" : "",
}));
export const registros = [
  [
    "Ansiedade no trabalho",
    "Relatou melhora ao estabelecer limites na rotina. Retomamos as estratégias para lidar com a sobrecarga e combinamos observar os momentos de tensão durante a semana.",
    "Ansiosa",
    "Tranquila",
  ],
  [
    "Rotina e qualidade do sono",
    "Identificou dificuldade para desacelerar à noite. Conversamos sobre hábitos de descanso e uma rotina possível para o fim do dia.",
    "Cansada",
    "Bem",
  ],
  [
    "Relações familiares",
    "Exploramos como expressar necessidades em situações de conflito.",
    "Agitada",
    "Bem",
  ],
].map(([demanda, notas, chegou, saiu], i) => ({
  id: i + 1,
  demanda,
  notas,
  chegou,
  saiu,
  data: dia(hoje, -7 * (i + 1)),
}));
export const pendencias = [1, 4, 0, 3].map((p, i) => ({
  id: i + 1,
  nome: pacientes[p].nome,
  vencimento: dia(hoje, i * 4 - 5),
  valor: [18000, 22000, 20000, 25000][i],
}));
export const resumo = { entrou: 864000, saiu: 235000, pendente: 85000 };
