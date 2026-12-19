CREATE TABLE pacientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL CHECK (length(trim(nome)) BETWEEN 1 AND 255),
  nome_social TEXT,
  cpf TEXT UNIQUE CHECK (length(cpf) = 11 AND cpf NOT GLOB '*[^0-9]*'),
  nascimento TEXT CHECK (date(nascimento, '+0 days') IS nascimento),
  telefone TEXT,
  email TEXT,
  endereco TEXT,
  observacoes TEXT,
  tipo TEXT NOT NULL DEFAULT 'Particular' CHECK (tipo IN ('Particular','Convênio')),
  convenio_nome TEXT,
  prazo_convenio_dias INTEGER NOT NULL DEFAULT 90 CHECK (prazo_convenio_dias >= 0),
  valor_sessao INTEGER CHECK (valor_sessao BETWEEN 0 AND 9999999),
  responsavel_nome TEXT,
  responsavel_cpf TEXT CHECK (length(responsavel_cpf) = 11 AND responsavel_cpf NOT GLOB '*[^0-9]*'),
  arquivado_em TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  CHECK (tipo != 'Convênio' OR length(trim(coalesce(convenio_nome,''))) > 0)
) STRICT;

CREATE TABLE anamneses (
  id INTEGER PRIMARY KEY,
  paciente INTEGER NOT NULL UNIQUE REFERENCES pacientes(id) ON DELETE RESTRICT,
  genero TEXT NOT NULL DEFAULT '',
  escolaridade TEXT NOT NULL DEFAULT '',
  ocupacao TEXT NOT NULL DEFAULT '',
  estado_civil TEXT NOT NULL DEFAULT '',
  cor TEXT NOT NULL DEFAULT '',
  queixa TEXT NOT NULL DEFAULT '',
  desde TEXT NOT NULL DEFAULT '',
  situacoes TEXT NOT NULL DEFAULT '',
  rede TEXT NOT NULL DEFAULT '',
  acompanhamento INTEGER NOT NULL DEFAULT 0 CHECK (acompanhamento IN (0,1)),
  duracao_anterior TEXT NOT NULL DEFAULT '',
  expectativas TEXT NOT NULL DEFAULT '',
  objetivos TEXT NOT NULL DEFAULT '',
  medicacao TEXT NOT NULL DEFAULT '',
  substancias TEXT NOT NULL DEFAULT '',
  choro INTEGER CHECK (choro IN (0,1)),
  tristeza INTEGER CHECK (tristeza IN (0,1)),
  pensamento INTEGER CHECK (pensamento IN (0,1)),
  linguagem INTEGER CHECK (linguagem IN (0,1)),
  risco INTEGER CHECK (risco IN (0,1)),
  observacoes TEXT NOT NULL DEFAULT '',
  rascunho INTEGER NOT NULL DEFAULT 1 CHECK (rascunho IN (0,1)),
  criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
) STRICT;

CREATE TABLE familiares (
  id INTEGER PRIMARY KEY,
  anamnese INTEGER NOT NULL REFERENCES anamneses(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  idade INTEGER CHECK (idade BETWEEN 0 AND 120),
  parentesco TEXT NOT NULL,
  ocupacao TEXT NOT NULL,
  faz_atendimento INTEGER NOT NULL CHECK (faz_atendimento IN (0,1)),
  criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
) STRICT;
CREATE INDEX familia_ficha ON familiares(anamnese);

CREATE TABLE registros_sessao (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  paciente INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
  sessao INTEGER UNIQUE REFERENCES sessoes(id) ON DELETE SET NULL,
  data TEXT NOT NULL CHECK (date(data, '+0 days') IS data),
  chegou TEXT,
  humor TEXT,
  saiu TEXT,
  demanda TEXT NOT NULL CHECK (length(trim(demanda)) BETWEEN 1 AND 255),
  anotacoes TEXT NOT NULL DEFAULT '' CHECK (length(anotacoes) <= 2000),
  editado_em TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
) STRICT;
CREATE INDEX historico_paciente ON registros_sessao(paciente, data DESC, id DESC);

CREATE TRIGGER registro_paciente_correto BEFORE INSERT ON registros_sessao
WHEN NEW.sessao IS NOT NULL AND NOT EXISTS (SELECT 1 FROM sessoes WHERE id=NEW.sessao AND paciente=NEW.paciente)
BEGIN
  SELECT RAISE(ABORT, 'Sessão de outro paciente');
END;
CREATE TRIGGER registro_vinculo_correto BEFORE UPDATE OF paciente,sessao ON registros_sessao
WHEN NEW.sessao IS NOT NULL AND NOT EXISTS (SELECT 1 FROM sessoes WHERE id=NEW.sessao AND paciente=NEW.paciente)
BEGIN
  SELECT RAISE(ABORT, 'Sessão de outro paciente');
END;

CREATE TABLE series (
 id INTEGER PRIMARY KEY,
 paciente INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
 dia_semana INTEGER NOT NULL CHECK(dia_semana BETWEEN 0 AND 6),
 inicio INTEGER NOT NULL CHECK(inicio BETWEEN 0 AND 1439),
 duracao INTEGER NOT NULL CHECK(duracao BETWEEN 5 AND 480),
 frequencia INTEGER NOT NULL CHECK(frequencia IN (7,14)),
 primeira TEXT NOT NULL,
 ultima TEXT NOT NULL,
 criado_em TEXT NOT NULL DEFAULT(datetime('now','localtime')),
 atualizado_em TEXT NOT NULL DEFAULT(datetime('now','localtime'))
) STRICT;
CREATE TABLE sessoes (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 paciente INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
 serie INTEGER REFERENCES series(id),
 data TEXT NOT NULL CHECK(date(data,'+0 days') IS data),
 inicio INTEGER NOT NULL CHECK(inicio BETWEEN 0 AND 1439),
 duracao INTEGER NOT NULL DEFAULT 50 CHECK(duracao BETWEEN 5 AND 480),
 status TEXT NOT NULL DEFAULT 'Agendada' CHECK(status IN ('Agendada','Realizada','Cancelada','Falta')),
 valor INTEGER CHECK(valor BETWEEN 0 AND 999999999),
 observacoes TEXT NOT NULL DEFAULT '' CHECK(length(observacoes)<=2000),
 criado_em TEXT NOT NULL DEFAULT(datetime('now','localtime')),
 atualizado_em TEXT NOT NULL DEFAULT(datetime('now','localtime'))
) STRICT;
CREATE INDEX por_data ON sessoes(data,inicio);
CREATE INDEX por_paciente ON sessoes(paciente,data);
CREATE TRIGGER preservar_registro BEFORE UPDATE OF paciente ON sessoes WHEN EXISTS
 (SELECT 1 FROM registros_sessao WHERE sessao=OLD.id AND paciente<>NEW.paciente)
 BEGIN SELECT RAISE(ABORT,'Registro vinculado'); END;
CREATE TABLE configuracoes (
 id INTEGER PRIMARY KEY CHECK(id=1),
 nome TEXT NOT NULL DEFAULT '',
 crp TEXT NOT NULL DEFAULT '',
 tema TEXT NOT NULL DEFAULT 'auto' CHECK(tema IN ('auto','claro','escuro')),
 criado_em TEXT NOT NULL DEFAULT(datetime('now','localtime')),
 atualizado_em TEXT NOT NULL DEFAULT(datetime('now','localtime'))
) STRICT;
INSERT INTO configuracoes(id) VALUES (1);
CREATE TABLE contas (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK(length(trim(nome)) BETWEEN 1 AND 255),
    tipo TEXT NOT NULL CHECK(tipo IN ('CNPJ','Pessoal','Dinheiro')),
    saldo_inicial INTEGER NOT NULL DEFAULT 0 CHECK(abs(saldo_inicial)<=999999999),
    data_saldo TEXT NOT NULL DEFAULT '0001-01-01' CHECK(date(data_saldo,'+0 days') IS data_saldo),
    criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
) STRICT;
INSERT INTO contas(id,nome,tipo) VALUES(1,'Dinheiro','Dinheiro');

CREATE TABLE categorias (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL COLLATE NOCASE CHECK(length(trim(nome)) BETWEEN 1 AND 255),
    natureza TEXT NOT NULL CHECK(natureza IN ('Receita','Despesa')),
    escopo TEXT NOT NULL CHECK(escopo IN ('Consultório','Pessoal')),
    ativa INTEGER NOT NULL DEFAULT 1 CHECK(ativa IN (0,1)),
    criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    UNIQUE(nome,natureza,escopo),
    UNIQUE(id,natureza),
    CHECK(id<>1 OR (ativa=1 AND natureza='Receita' AND escopo='Consultório'))
) STRICT;
INSERT INTO categorias(id,nome,natureza,escopo) VALUES
 (1,'Consulta','Receita','Consultório'),
 (2,'Materiais','Despesa','Consultório'),
 (3,'Aluguel do consultório','Despesa','Consultório'),
 (4,'Supervisão clínica','Despesa','Consultório'),
 (5,'Anuidade de conselho profissional','Despesa','Consultório'),
 (6,'Outro','Despesa','Consultório'),
 (7,'Outro','Receita','Consultório'),
 (8,'Outro','Despesa','Pessoal'),
 (9,'Outro','Receita','Pessoal');

CREATE TABLE transferencias (
    id INTEGER PRIMARY KEY,
    conta_origem INTEGER NOT NULL REFERENCES contas(id),
    conta_destino INTEGER NOT NULL REFERENCES contas(id),
    valor INTEGER NOT NULL CHECK(valor BETWEEN 1 AND 999999999),
    data TEXT NOT NULL CHECK(date(data,'+0 days') IS data),
    criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    CHECK(conta_origem<>conta_destino)
) STRICT;

CREATE TABLE recorrencias (
    id INTEGER PRIMARY KEY,
    descricao TEXT NOT NULL CHECK(length(trim(descricao)) BETWEEN 1 AND 255),
    valor INTEGER NOT NULL CHECK(valor BETWEEN 1 AND 999999999),
    categoria INTEGER NOT NULL REFERENCES categorias(id),
    conta INTEGER NOT NULL REFERENCES contas(id),
    dia INTEGER NOT NULL CHECK(dia BETWEEN 1 AND 31),
    inicio TEXT NOT NULL CHECK(date(inicio||'-01','+0 days') IS inicio||'-01'),
    ativa INTEGER NOT NULL DEFAULT 1 CHECK(ativa IN (0,1)),
    criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
) STRICT;

CREATE TABLE lancamentos (
    id INTEGER PRIMARY KEY,
    natureza TEXT NOT NULL CHECK(natureza IN ('Receita','Despesa')),
    conta INTEGER REFERENCES contas(id),
    categoria INTEGER NOT NULL,
    descricao TEXT NOT NULL CHECK(length(trim(descricao)) BETWEEN 1 AND 255),
    valor INTEGER NOT NULL CHECK(valor BETWEEN 1 AND 999999999),
    competencia TEXT NOT NULL CHECK(date(competencia,'+0 days') IS competencia),
    vencimento TEXT CHECK(vencimento IS NULL OR date(vencimento,'+0 days') IS vencimento),
    pago_em TEXT CHECK(pago_em IS NULL OR date(pago_em,'+0 days') IS pago_em),
    forma TEXT CHECK(forma IN ('Dinheiro','Pix','Cartão','Transferência','Boleto','Outro')),
    status TEXT NOT NULL DEFAULT 'Pendente' CHECK(status IN ('Pendente','Pago','Cancelado')),
    paciente INTEGER REFERENCES pacientes(id),
    sessao INTEGER UNIQUE REFERENCES sessoes(id) ON DELETE SET NULL,
    recorrencia INTEGER REFERENCES recorrencias(id),
    mes_recorrencia TEXT,
    recebido_como TEXT CHECK(recebido_como IN ('Pessoa física','CNPJ')),
    documento_emitido INTEGER NOT NULL DEFAULT 0 CHECK(documento_emitido IN (0,1)),
    observacoes TEXT CHECK(length(observacoes)<=2000),
    criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    FOREIGN KEY(categoria,natureza) REFERENCES categorias(id,natureza),
    UNIQUE(recorrencia,mes_recorrencia),
    CHECK((recorrencia IS NULL)=(mes_recorrencia IS NULL)),
    CHECK((status='Pago')=(pago_em IS NOT NULL)),
    CHECK(status<>'Pago' OR conta IS NOT NULL),
    CHECK(sessao IS NULL OR (natureza='Receita' AND paciente IS NOT NULL)),
    CHECK(status<>'Pago' OR natureza<>'Receita' OR paciente IS NULL OR recebido_como IS NOT NULL)
) STRICT;
CREATE INDEX idx_lancamentos_paciente ON lancamentos(paciente);
CREATE INDEX idx_lancamentos_status ON lancamentos(status,pago_em);

CREATE TABLE cartoes (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK(length(trim(nome)) BETWEEN 1 AND 255),
    dia_fechamento INTEGER NOT NULL CHECK(dia_fechamento BETWEEN 1 AND 31),
    dia_vencimento INTEGER NOT NULL CHECK(dia_vencimento BETWEEN 1 AND 31),
    conta INTEGER NOT NULL REFERENCES contas(id),
    criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
) STRICT;

CREATE TABLE pessoas (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK(length(trim(nome)) BETWEEN 1 AND 255),
    criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
) STRICT;

CREATE TABLE compras (
    id INTEGER PRIMARY KEY,
    cartao INTEGER NOT NULL REFERENCES cartoes(id),
    pessoa INTEGER REFERENCES pessoas(id),
    descricao TEXT NOT NULL CHECK(length(trim(descricao)) BETWEEN 1 AND 255),
    valor_total INTEGER NOT NULL CHECK(valor_total BETWEEN 1 AND 999999999),
    numero_parcelas INTEGER NOT NULL CHECK(numero_parcelas BETWEEN 1 AND valor_total),
    primeira_parcela INTEGER NOT NULL CHECK(primeira_parcela BETWEEN 1 AND numero_parcelas),
    data TEXT NOT NULL CHECK(date(data,'+0 days') IS data),
    categoria INTEGER NOT NULL REFERENCES categorias(id),
    criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
) STRICT;

CREATE TABLE parcelas (
    id INTEGER PRIMARY KEY,
    compra INTEGER NOT NULL REFERENCES compras(id),
    numero INTEGER NOT NULL CHECK(numero>=1),
    mes_fatura TEXT NOT NULL CHECK(date(mes_fatura||'-01','+0 days') IS mes_fatura||'-01'),
    valor INTEGER NOT NULL CHECK(valor BETWEEN 1 AND 999999999),
    reembolsada_em TEXT CHECK(reembolsada_em IS NULL OR date(reembolsada_em,'+0 days') IS reembolsada_em),
    conta INTEGER REFERENCES contas(id),
    criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    CHECK((reembolsada_em IS NULL)=(conta IS NULL)),
    UNIQUE(compra,numero)
) STRICT;
CREATE INDEX idx_parcelas_mes ON parcelas(mes_fatura);

CREATE TABLE faturas (
    id INTEGER PRIMARY KEY,
    cartao INTEGER NOT NULL REFERENCES cartoes(id),
    mes TEXT NOT NULL CHECK(date(mes||'-01','+0 days') IS mes||'-01'),
    paga_em TEXT NOT NULL CHECK(date(paga_em,'+0 days') IS paga_em),
    conta INTEGER NOT NULL REFERENCES contas(id),
    criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    UNIQUE(cartao,mes)
) STRICT;

CREATE TRIGGER conflito_nova BEFORE INSERT ON sessoes WHEN NEW.status <> 'Cancelada' AND EXISTS (
 SELECT 1 FROM sessoes s WHERE s.data BETWEEN date(NEW.data,'-1 day') AND date(NEW.data,'+1 day')
 AND s.status <> 'Cancelada'
 AND unixepoch(s.data)+60*s.inicio < unixepoch(NEW.data)+60*(NEW.inicio+NEW.duracao)
 AND unixepoch(NEW.data)+60*NEW.inicio < unixepoch(s.data)+60*(s.inicio+s.duracao)
) BEGIN SELECT RAISE(ABORT,'Conflito'); END;
CREATE TRIGGER conflito_edicao BEFORE UPDATE OF inicio,duracao,data,status ON sessoes WHEN NEW.status <> 'Cancelada' AND EXISTS (
 SELECT 1 FROM sessoes s WHERE s.data BETWEEN date(NEW.data,'-1 day') AND date(NEW.data,'+1 day')
 AND s.id <> OLD.id AND s.status <> 'Cancelada'
 AND unixepoch(s.data)+60*s.inicio < unixepoch(NEW.data)+60*(NEW.inicio+NEW.duracao)
 AND unixepoch(NEW.data)+60*NEW.inicio < unixepoch(s.data)+60*(s.inicio+s.duracao)
) BEGIN SELECT RAISE(ABORT,'Conflito'); END;
