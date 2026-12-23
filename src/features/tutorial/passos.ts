import { dataBr, local } from "@/shared/datas";
import { centavos } from "@/shared/format";
import type { acompanharExemplo } from "./service";

type Acompanhamento = Awaited<ReturnType<typeof acompanharExemplo>>;

export const partes = [
  "Boas-vindas",
  "Cadastrar o paciente",
  "Marcar na agenda",
  "Atender",
  "Receber e concluir",
  "Onde tudo fica",
] as const;

export type Passo = {
  parte: number;
  titulo: string;
  texto: string;
  alvo?: string | (() => Element | null);
  lado?: "top" | "right" | "bottom" | "left";
  /** Action the person must take. The step moves on by itself once `pronto`. */
  faca?: string;
  pronto?: () => boolean | Promise<boolean>;
  /** Reason not to move on yet, shown in the balloon. */
  impede?: () => string | undefined;
  /** Shown without letting the person use it. */
  soOlhar?: boolean;
  /** Other places that can be used during the step. */
  permitir?: string;
  /** Skips the step when it does not apply. */
  pula?: () => boolean;
};

const q = (seletor: string) => document.querySelector(seletor);
const valor = (seletor: string) =>
  document.querySelector<HTMLInputElement>(seletor)?.value.trim() ?? "";
const rotulo = (seletor: string) => () => q(seletor)?.closest("label") ?? null;
const janela = () => q("dialog[open]");
const pagina = (nome: string) => () =>
  !!q(`aside [title="${nome}"][aria-current="page"]`);
const temValor = (campo: string) => () =>
  (centavos.safeParse(valor(campo)).data ?? 0) > 0
    ? undefined
    : "Digite um valor maior que zero, como 150,00.";

export function criarPassos(acompanhamento: Acompanhamento): Passo[] {
  let sessao = 0;
  const cartao = (dentro = "") => q(`[data-sessao="${sessao}"]${dentro}`);
  const agenda = ".painel-agenda";
  const registro = ".dialogo-amplo";

  return [
    {
      parte: 0,
      titulo: "Vamos fazer um atendimento completo",
      texto:
        "Você vai cadastrar um paciente, marcar uma sessão, atender, anotar e receber. É tudo de verdade, com um paciente de exemplo. <b>No fim, dá para apagar tudo.</b>",
    },
    {
      parte: 0,
      alvo: "aside nav",
      soOlhar: true,
      titulo: "O menu do aplicativo",
      texto:
        "<b>Hoje</b> mostra o dia. <b>Agenda</b>, a semana. <b>Pacientes</b> guarda as fichas. <b>Convênios</b>, os valores de cada convênio. <b>Dinheiro</b>, o que entrou e o que falta receber.",
    },
    {
      parte: 1,
      alvo: 'aside nav [title="Pacientes"]',
      titulo: "Tudo começa pelo paciente",
      texto: "Antes de marcar uma sessão, a pessoa precisa de um cadastro.",
      faca: "Clique em <b>Pacientes</b>.",
      pronto: pagina("Pacientes"),
    },
    {
      parte: 1,
      alvo: '[data-guia="novo-paciente"]',
      titulo: "Abra um cadastro",
      texto: "A lista de pacientes fica nesta tela.",
      faca: "Clique em <b>Novo paciente</b>.",
      pronto: () => !!q('dialog[open] [name="nome"]'),
    },
    {
      parte: 1,
      alvo: rotulo('dialog[open] [name="nome"]'),
      lado: "left",
      titulo: "Escreva o nome",
      texto:
        "Use um nome inventado, como <b>Paciente Exemplo</b>. Este é o único campo obrigatório.",
      impede: () =>
        valor('dialog[open] [name="nome"]')
          ? undefined
          : "Escreva um nome para continuar.",
    },
    {
      parte: 1,
      alvo: () => q('dialog[open] [name="cpf"]')?.closest(".grid") ?? null,
      lado: "left",
      titulo: "Dados de contato",
      texto:
        "CPF, nascimento, telefone e e-mail são opcionais. Preencha o que tiver e complete depois, pela ficha. Agora pode deixar em branco.",
    },
    {
      parte: 1,
      alvo: rotulo('dialog[open] [name="valor_sessao"]'),
      lado: "left",
      titulo: "Quanto custa a sessão",
      texto:
        "Este valor aparece sozinho a cada agendamento. Digite <b>150,00</b>. Em paciente de convênio, o valor vem do convênio.",
      impede: temValor('dialog[open] [name="valor_sessao"]'),
    },
    {
      parte: 1,
      alvo: "dialog[open] .opcional",
      lado: "left",
      soOlhar: true,
      titulo: "Criança ou adolescente?",
      texto:
        "Marcando esta caixa, você informa o responsável, quem paga ou o contato de emergência. No exemplo, não precisa.",
    },
    {
      parte: 1,
      alvo: '[data-guia="salvar-paciente"]',
      lado: "left",
      titulo: "Salve o cadastro",
      texto: "Se faltar algo, o campo fica vermelho e diz o motivo.",
      faca: "Clique em <b>Salvar</b>.",
      pronto: async () =>
        !janela() && !!(await acompanhamento.procurarPaciente()),
    },
    {
      parte: 1,
      alvo: () => q(`[data-paciente="${acompanhamento.exemplo?.id}"]`),
      soOlhar: true,
      titulo: "Paciente cadastrado",
      texto:
        "Clicar no nome abre a ficha, com histórico, cadastro e pagamentos. O botão <b>Agendar</b>, ao lado, marca uma sessão direto daqui.",
    },
    {
      parte: 2,
      alvo: 'aside nav [title="Agenda"]',
      titulo: "Agora, a agenda",
      texto: "Vamos marcar a sessão pelo calendário.",
      faca: "Clique em <b>Agenda</b>.",
      pronto: pagina("Agenda"),
    },
    {
      parte: 2,
      alvo: ".filtros",
      soOlhar: true,
      titulo: "Escolher o período",
      texto:
        "As setas mudam de semana, e o calendário vai direto a uma data. À direita, você troca entre a semana inteira e um dia só.",
    },
    {
      parte: 2,
      alvo: '[data-guia="hoje"]',
      lado: "left",
      permitir: '[data-guia="nova-sessao"]',
      titulo: "Marque para hoje",
      texto:
        "Este é o dia de hoje. Cada espaço vazio é um horário livre, de meia em meia hora. Se não houver horário livre, use <b>Nova sessão</b>.",
      faca: "Clique em um <b>horário livre</b>.",
      pronto: () => !!q(`${agenda}[open] [name="hora"]`),
    },
    {
      parte: 2,
      alvo: `${agenda} .select-raiz`,
      lado: "left",
      titulo: "Quem vai ser atendido",
      texto:
        "Quem já tem cadastro aparece nesta lista. Para alguém que acabou de ligar, existe o botão <b>Paciente novo</b>.",
      faca: "Escolha o <b>paciente de exemplo</b>.",
      pronto: () =>
        valor(`${agenda} .select-raiz input`) ===
        String(acompanhamento.exemplo?.id),
      impede: () =>
        valor(`${agenda} .select-raiz input`)
          ? "Escolha o paciente de exemplo que você acabou de cadastrar."
          : undefined,
    },
    {
      parte: 2,
      alvo: `${agenda} .agenda-linha-3`,
      lado: "left",
      titulo: "Data, hora e duração",
      texto:
        "O horário já veio do seu clique. Para um horário quebrado, como 08:12, é só digitar. Deixe a data de hoje.",
      impede: () =>
        valor(`${agenda} .campo-data input`) === dataBr(local())
          ? undefined
          : "Para o tutorial, deixe a data de hoje.",
    },
    {
      parte: 2,
      alvo: `${agenda} .agenda-linha-3 + .agenda-linha`,
      lado: "left",
      soOlhar: true,
      titulo: "Repetição e valor",
      texto:
        "<b>Repetir</b> marca toda semana, ou a cada duas, por 12 semanas. O valor veio do cadastro e pode mudar só nesta sessão.",
    },
    {
      parte: 2,
      alvo: `${agenda} .agenda-acoes`,
      lado: "left",
      permitir: `${agenda}:has([role="alert"]) .agenda-linha-3`,
      titulo: "Confirme",
      texto: "Se o horário já estiver ocupado, o aplicativo avisa.",
      faca: "Clique em <b>Agendar</b>.",
      pronto: async () => {
        const marcada = !janela() && (await acompanhamento.sessao());
        if (marcada) sessao = marcada.id;
        return !!marcada;
      },
    },
    {
      parte: 2,
      alvo: () => cartao(),
      soOlhar: true,
      titulo: "Sessão marcada",
      texto:
        "Ela já está no calendário. Clicando nela, você muda o horário, cancela ou registra uma falta.",
    },
    {
      parte: 3,
      alvo: 'aside nav [title="Hoje"]',
      titulo: "Chegou a hora do atendimento",
      texto: "No dia a dia, é por aqui que você começa.",
      faca: "Clique em <b>Hoje</b>.",
      pronto: pagina("Hoje"),
    },
    {
      parte: 3,
      alvo: ".lateral > .painel",
      soOlhar: true,
      titulo: "O que não pode ser esquecido",
      texto:
        "Aqui aparecem sessões sem conclusão, sessões sem anotação e pagamentos atrasados.",
    },
    {
      parte: 3,
      alvo: () =>
        cartao(' [data-guia="atender"]') ?? cartao(" .estado") ?? cartao(),
      titulo: "Comece o atendimento",
      texto:
        "O botão <b>Atender</b> abre as anotações da sessão. Se o horário já passou, o cartão avisa que ela está sem conclusão.",
      faca: "Clique no <b>botão em destaque</b>.",
      pronto: () =>
        !!q(`${registro}[open]`) || !!q(`${agenda}[open] .agenda-acoes`),
    },
    {
      parte: 3,
      pula: () => !!q(`${registro}[open]`),
      alvo: `${agenda} [data-guia="atender"]`,
      lado: "left",
      titulo: "Abra as anotações",
      texto:
        "Esta é a sessão. Daqui você também muda o horário, registra falta ou cancela.",
      faca: "Clique em <b>Atender</b>.",
      pronto: () => !!q(`${registro}[open]`),
    },
    {
      parte: 3,
      alvo: rotulo(`${registro} [name="demanda"]`),
      titulo: "O assunto da sessão",
      texto:
        "Resuma em poucas palavras. Por exemplo: <b>Primeira conversa</b>.",
      impede: () =>
        valor(`${registro} [name="demanda"]`)
          ? undefined
          : "Escreva a demanda principal, como Primeira conversa.",
    },
    {
      parte: 3,
      alvo: rotulo(`${registro} [name="anotacoes"]`),
      titulo: "Suas anotações",
      texto:
        "Escreva à vontade, ou deixe em branco no exemplo. <b>O texto é guardado sozinho enquanto você digita</b>, mesmo se fechar a janela.",
    },
    {
      parte: 3,
      alvo: `${registro} .reg-humores`,
      lado: "top",
      titulo: "Como a pessoa estava",
      texto:
        "Opcional. Ajuda a comparar como ela chegou, ficou e saiu ao longo das sessões.",
    },
    {
      parte: 3,
      alvo: rotulo(`${registro} [name="retomar"]`),
      lado: "top",
      titulo: "Lembrete para a próxima vez",
      texto:
        "O que você escrever aqui aparece em destaque quando abrir o próximo atendimento desta pessoa.",
    },
    {
      parte: 3,
      alvo: `${registro} .reg-contexto`,
      lado: "left",
      soOlhar: true,
      titulo: "O contexto ao lado",
      texto:
        "Mostra o último registro e o resumo da anamnese. <b>Avaliar risco</b> guarda a data, o nível e o que foi feito.",
    },
    {
      parte: 3,
      alvo: '[data-guia="salvar-concluir"]',
      lado: "top",
      titulo: "Termine o atendimento",
      texto: "Isto guarda as anotações e segue para o pagamento.",
      faca: "Clique em <b>Salvar e concluir sessão</b>.",
      pronto: () => !!q(`${agenda}[open] [name="escolha"]`),
    },
    {
      parte: 4,
      alvo: rotulo(`${agenda} [name="valor"]`),
      lado: "left",
      titulo: "Confira o valor",
      texto: "É o valor do cadastro. Mude aqui se hoje foi diferente.",
      impede: temValor(`${agenda} [name="valor"]`),
    },
    {
      parte: 4,
      alvo: `${agenda} .agenda-pagamento`,
      lado: "left",
      titulo: "A pessoa já pagou?",
      texto:
        "<b>Recebi agora</b> registra a entrada. <b>Ficou a receber</b> guarda a cobrança com vencimento.",
      faca: "Marque <b>Recebi agora</b>.",
      pronto: () =>
        !!q(`${agenda} .agenda-radios label:first-child input:checked`),
      impede: () =>
        q(`${agenda} .agenda-radios label:last-child input:checked`)
          ? "Também funciona, mas para o tutorial marque Recebi agora."
          : undefined,
    },
    {
      parte: 4,
      alvo: () =>
        q(`${agenda} [name="forma"]`)?.closest(".select-raiz") ?? null,
      lado: "left",
      titulo: "Como pagou",
      texto: "Pix, dinheiro, cartão e outras formas.",
      faca: "Escolha uma <b>forma de pagamento</b>.",
      pronto: () => !!valor(`${agenda} [name="forma"]`),
    },
    {
      parte: 4,
      alvo: `${agenda} .opcional`,
      lado: "left",
      soOlhar: true,
      titulo: "Data e conta",
      texto:
        "O aplicativo mostra em que dia e em qual conta o dinheiro vai entrar. Marque a caixa só se precisar mudar.",
    },
    {
      parte: 4,
      alvo: `${agenda} .agenda-acoes`,
      lado: "left",
      titulo: "Último clique",
      texto: "A sessão passa a contar como realizada e paga.",
      faca: "Clique em <b>Concluir</b>.",
      pronto: async () =>
        !janela() && (await acompanhamento.sessao())?.status === "Realizada",
    },
    {
      parte: 5,
      alvo: ".ficha-registros",
      soOlhar: true,
      titulo: "O atendimento ficou guardado",
      texto:
        "Você está na ficha do paciente. O histórico reúne registros, faltas e cancelamentos, com busca.",
    },
    {
      parte: 5,
      alvo: ".ficha-vazia, .ficha-anamnese",
      soOlhar: true,
      titulo: "Anamnese",
      texto:
        "Preencha quando quiser, no seu ritmo. O rascunho é guardado e dá para continuar depois.",
    },
    {
      parte: 5,
      alvo: ".fixo .abas",
      soOlhar: true,
      titulo: "As partes da ficha",
      texto:
        "<b>Prontuário</b> tem o histórico. <b>Cadastro</b>, os dados e os responsáveis. <b>Pagamentos</b>, o que a pessoa pagou ou deve.",
    },
    {
      parte: 5,
      alvo: 'aside nav [title="Dinheiro"]',
      titulo: "Para onde foi o pagamento",
      texto: "O que você recebeu já entrou no financeiro.",
      faca: "Clique em <b>Dinheiro</b>.",
      pronto: pagina("Dinheiro"),
    },
    {
      parte: 5,
      alvo: ".totais",
      soOlhar: true,
      titulo: "O resumo do mês",
      texto:
        "O recebimento já aparece aqui. Mais abaixo ficam as pendências, e nas abas, os lançamentos, o cartão e as contas.",
    },
    {
      parte: 5,
      alvo: "aside .busca",
      soOlhar: true,
      titulo: "Achar alguém depressa",
      texto: "A busca abre a ficha de qualquer paciente, de qualquer tela.",
    },
    {
      parte: 5,
      alvo: "aside .controles",
      soOlhar: true,
      titulo: "Alguém olhando a tela?",
      texto:
        "O botão do <b>olho</b> esconde nomes e valores na hora. O outro muda entre tema claro e escuro.",
    },
    {
      parte: 5,
      alvo: 'aside [title="Ajustes"]',
      titulo: "Falta o mais importante",
      texto: "Os dados ficam só neste computador. Por isso, guarde cópias.",
      faca: "Clique em <b>Ajustes</b>.",
      pronto: () => q("main h1")?.textContent === "Ajustes",
    },
    {
      parte: 5,
      alvo: "#copias-seguranca",
      soOlhar: true,
      titulo: "Cópias de segurança",
      texto:
        "Depois do tutorial, clique em <b>Escolher pasta</b> e use, de preferência, um disco externo ou uma pasta sincronizada. O aplicativo passa a guardar uma cópia por dia.",
    },
  ];
}
