import initSqlJs from "sql.js";
import wasm from "sql.js/dist/sql-wasm.wasm?url";
import inicial from "../../src-tauri/migrations/001_inicial.sql?raw";
import configuracoes from "../../src-tauri/migrations/002_configuracoes.sql?raw";
import convenios from "../../src-tauri/migrations/003_convenios.sql?raw";
import lancamentosConvenio from "../../src-tauri/migrations/004_lancamentos_convenio.sql?raw";
import pessoas from "../../src-tauri/migrations/005_pessoas_e_rascunhos.sql?raw";
import semResponsavel from "../../src-tauri/migrations/006_sem_responsavel.sql?raw";
import risco from "../../src-tauri/migrations/007_avaliacoes_risco.sql?raw";
import { instalarBanco, type Parametro } from "@/shared/db";
import { dia, local } from "@/shared/datas";

export async function prepararNavegador() {
  const SQL = await initSqlJs({ locateFile: () => wasm });
  const db = new SQL.Database();
  db.run("PRAGMA foreign_keys=ON;");
  db.run(inicial);
  db.run(configuracoes);
  db.run(convenios);
  db.run(lancamentosConvenio);
  db.run(pessoas);
  db.run(semResponsavel);
  db.run(risco);

  instalarBanco({
    async consultar<T>(sql: string, params: Parametro[] = []) {
      const stmt = db.prepare(sql);
      stmt.bind(params);
      const linhas: Record<string, unknown>[] = [];
      while (stmt.step()) {
        linhas.push(stmt.getAsObject());
      }
      stmt.free();
      return linhas as T[];
    },
    async executarTransacao(comandos) {
      db.run("BEGIN");
      try {
        for (const comando of comandos) db.run(comando.sql, comando.params);
        db.run("COMMIT");
      } catch (erro) {
        db.run("ROLLBACK");
        throw erro;
      }
    },
  });

  const hoje = local();
  const agora = new Date();
  const minuto = agora.getHours() * 60 + agora.getMinutes();
  const base = Math.min(780, Math.max(480, Math.floor(minuto / 60) * 60 - 60));
  const inserirPaciente = (
    nome: string,
    cpf: string | null,
    nascimento: string | null,
    telefone: string | null,
    valor: number,
    tipo = "Particular",
  ) => {
    db.run(
      "INSERT INTO pacientes(nome,cpf,nascimento,telefone,email,tipo,valor_sessao) VALUES(?,?,?,?,?,?,?)",
      [
        nome,
        cpf,
        nascimento,
        telefone,
        nome.toLowerCase().split(" ")[0] + "@exemplo.test",
        tipo,
        valor,
      ],
    );
    return db.exec("SELECT last_insert_rowid()")[0].values[0][0] as number;
  };

  const marina = inserirPaciente(
    "Marina Costa",
    "52998224725",
    "1992-04-18",
    "(82) 99911-1001",
    18000,
  );
  const rafael = inserirPaciente(
    "Rafael Nunes",
    "11144477735",
    "1988-09-03",
    "(82) 99911-1002",
    22000,
  );
  const ana = inserirPaciente(
    "Ana Beatriz Lima",
    "39053344705",
    "1992-06-12",
    "(82) 99911-1003",
    25000,
  );
  const lucas = inserirPaciente(
    "Lucas Martins",
    null,
    "1999-01-25",
    "(82) 99911-1004",
    20000,
  );
  const clara = inserirPaciente(
    "Clara Rocha",
    null,
    "1985-11-08",
    "(82) 99911-1005",
    22000,
  );
  db.run(
    "INSERT INTO convenios(nome,valor_sessao,duracao_sessao,prazo_dias) VALUES('Bradesco Saúde',1300,30,30)",
  );
  db.run(
    "UPDATE pacientes SET tipo='Convênio', convenio_id=(SELECT id FROM convenios WHERE nome='Bradesco Saúde'), convenio_nome='Bradesco Saúde', valor_sessao=NULL WHERE id=?",
    [clara],
  );

  db.run(
    `INSERT INTO anamneses(paciente,genero,escolaridade,ocupacao,estado_civil,cor,queixa,desde,situacoes,rede,acompanhamento,duracao_anterior,expectativas,objetivos,medicacao,substancias,choro,tristeza,pensamento,linguagem,risco,observacoes,rascunho) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      ana,
      "Feminino",
      "Superior completo",
      "Analista de sistemas",
      "Solteiro(a)",
      "Parda",
      "Ansiedade e sobrecarga no trabalho",
      "Há 8 meses",
      "Reuniões, prazos e conflitos com liderança",
      "Namorado e amiga próxima",
      1,
      "1 ano",
      "Aprender a estabelecer limites sem culpa",
      "Conciliar rotina de sono e trabalho",
      "Psicoterapia sem medicação contínua",
      "Álcool social",
      1,
      1,
      1,
      1,
      1,
      "Demonstra boa adesão e reflexão sobre os próprios padrões.",
      0,
    ],
  );
  db.run(
    "INSERT INTO pessoas_paciente(id,paciente,nome,idade,parentesco,ocupacao,telefone,cpf,familiar,emergencia) VALUES('marcia',?,?,?,?,?,?,?,1,1)",
    [
      ana,
      "Márcia Lima",
      58,
      "Mãe",
      "Professora aposentada",
      "(82) 99911-2003",
      "11144477735",
    ],
  );

  for (const [dias, nivel, conduta] of [
    [-40, "Alto", "Família avisada e encaminhamento ao CAPS."],
    [-12, "Moderado", "Plano de segurança revisto. Retorno em uma semana."],
  ] as const)
    db.run(
      "INSERT INTO avaliacoes_risco(paciente,data,nivel,observado,conduta,criado_em) VALUES(?,?,?,?,?,datetime('now','localtime','+1 minute'))",
      [ana, dia(hoje, dias), nivel, "Exemplo fictício.", conduta],
    );
  db.run("UPDATE anamneses SET risco_em='2020-01-01 00:00:00'");

  const inserirSessao = (
    paciente: number,
    data: string,
    inicio: number,
    duracao: number,
    status: string,
    valor: number,
  ) =>
    Number(
      db.exec(
        `INSERT INTO sessoes(paciente,data,inicio,duracao,status,valor,observacoes) VALUES(${paciente},'${data}',${inicio},${duracao},'${status}',${valor},'') RETURNING id`,
      )[0].values[0][0],
    );

  const s1 = inserirSessao(marina, hoje, base, 50, "Realizada", 18000);
  const s2 = inserirSessao(rafael, hoje, base + 60, 50, "Realizada", 22000);
  const s3 = inserirSessao(ana, hoje, base + 120, 50, "Agendada", 25000);
  const s4 = inserirSessao(lucas, hoje, base + 180, 50, "Agendada", 20000);
  const passada = inserirSessao(
    clara,
    hoje,
    Math.max(0, base - 60),
    50,
    "Agendada",
    2600,
  );
  const caio = inserirPaciente(
    "Caio Mendes",
    null,
    dia(hoje, -4000),
    "(82) 99911-1006",
    18000,
  );
  db.run(
    "INSERT INTO pessoas_paciente(id,paciente,nome,parentesco,responsavel_pagamento) VALUES('paula',?,'Paula Mendes','Mãe',1)",
    [caio],
  );
  inserirSessao(clara, dia(hoje, -1), 600, 50, "Agendada", 2600);
  inserirSessao(ana, dia(hoje, -21), 600, 50, "Falta", 25000);
  db.run(
    "UPDATE sessoes SET observacoes='Avisou em cima da hora por causa do trabalho.' WHERE status='Falta'",
  );
  void s3;
  void s4;
  void passada;

  db.run(
    "INSERT INTO registros_sessao(paciente,sessao,data,humor,demanda,anotacoes,retomar) VALUES(?,?,?,?,?,?,?)",
    [
      ana,
      null,
      dia(hoje, -7),
      "Ansioso",
      "Ansiedade no trabalho",
      "Relatou melhora ao estabelecer limites na rotina. Retomamos estratégias para lidar com a sobrecarga.",
      "Perguntar como foi a conversa com a liderança.",
    ],
  );
  db.run(
    "INSERT INTO registros_sessao(paciente,sessao,data,humor,demanda,anotacoes) VALUES(?,?,?,?,?,?)",
    [
      ana,
      null,
      dia(hoje, -14),
      "Cansado",
      "Rotina e qualidade do sono",
      "Conversamos sobre hábitos de descanso e uma rotina possível para o fim do dia.",
    ],
  );

  db.run(
    "INSERT INTO lancamentos(natureza,conta,categoria,descricao,valor,competencia,vencimento,pago_em,forma,status,paciente,sessao,recebido_como) VALUES('Receita',1,1,?,?,?,?,?,?,?,?,?,?)",
    [
      "Sessão de " + marina,
      18000,
      hoje,
      null,
      hoje,
      "Pix",
      "Pago",
      marina,
      s1,
      "Pessoa física",
    ],
  );
  db.run(
    "INSERT INTO lancamentos(natureza,conta,categoria,descricao,valor,competencia,vencimento,status,paciente,sessao) VALUES('Receita',1,1,?,?,?,?,?,?,?)",
    ["Sessão de " + rafael, 22000, hoje, dia(hoje, -2), "Pendente", rafael, s2],
  );
  db.run(
    "INSERT INTO lancamentos(natureza,conta,categoria,descricao,valor,competencia,vencimento,status,paciente) VALUES('Receita',1,1,?,?,?,?,?,?)",
    ["Acompanhamento mensal", 8500, hoje, dia(hoje, 5), "Pendente", clara],
  );
  db.run(
    "INSERT INTO lancamentos(natureza,conta,categoria,descricao,valor,competencia,pago_em,forma,status) VALUES('Despesa',1,3,?,?,?,?,?,?)",
    ["Aluguel do consultório", 120000, hoje, hoje, "Transferência", "Pago"],
  );
  db.run(
    "INSERT INTO sessoes(paciente,data,inicio,duracao,status,valor,observacoes) VALUES(?,?,?,?,?,?,?)",
    [marina, dia(hoje, 1), 540, 50, "Agendada", 18000, ""],
  );
  db.run(
    "INSERT INTO sessoes(paciente,data,inicio,duracao,status,valor,observacoes) VALUES(?,?,?,?,?,?,?)",
    [ana, dia(hoje, 3), 600, 50, "Agendada", 25000, ""],
  );
  db.run(
    "UPDATE configuracoes SET nome='Dra. Helena Souza',crp='06/12345' WHERE id=1",
  );
}
