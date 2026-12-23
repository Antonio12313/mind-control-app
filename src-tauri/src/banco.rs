use crate::{ARQUIVO, Resposta, Resulta, chaves::Chave};
use rusqlite::{
    Connection, OpenFlags,
    hooks::{AuthAction, AuthContext, Authorization},
    params_from_iter,
    types::Value as Sql,
};
use serde::Deserialize;
use serde_json::{Map, Value};
use std::{fmt::Write, path::Path};
use zeroize::Zeroizing;

pub const BANCO: &str = "clinica.db";
const APP: i64 = 0x53454e43;
const MIGRACOES: &[&str] = &[
    include_str!("../migrations/001_inicial.sql"),
    include_str!("../migrations/002_configuracoes.sql"),
    include_str!("../migrations/003_convenios.sql"),
    include_str!("../migrations/004_lancamentos_convenio.sql"),
    include_str!("../migrations/005_pessoas_e_rascunhos.sql"),
    include_str!("../migrations/006_sem_responsavel.sql"),
    include_str!("../migrations/007_avaliacoes_risco.sql"),
];
const OPERACAO: &str =
    "Não foi possível salvar ou consultar os dados. Confira os campos e tente novamente.";

pub fn conectar(pasta: &Path, chave: &Chave, novo: bool) -> Resulta<Connection> {
    let mut flags = OpenFlags::SQLITE_OPEN_READ_WRITE;
    if novo {
        flags |= OpenFlags::SQLITE_OPEN_CREATE;
    }
    let db = Connection::open_with_flags(pasta.join(BANCO), flags).map_err(|_| ARQUIVO)?;
    let mut raw = Zeroizing::new(String::with_capacity(67));
    raw.push_str("x'");
    for b in chave.iter() {
        write!(&mut *raw, "{b:02x}").map_err(|_| ARQUIVO)?
    }
    raw.push('\'');
    db.pragma_update(None, "key", raw.as_str())
        .map_err(|_| ARQUIVO)?;
    db.execute_batch("PRAGMA cipher_log_level = NONE; PRAGMA foreign_keys=ON; PRAGMA trusted_schema=OFF; PRAGMA temp_store=MEMORY;").map_err(|_|ARQUIVO)?;
    let _: String = db
        .query_row("PRAGMA cipher_version", [], |r| r.get(0))
        .map_err(|_| ARQUIVO)?;
    if !novo {
        let app: i64 = db
            .query_row("PRAGMA application_id", [], |r| r.get(0))
            .map_err(|_| ARQUIVO)?;
        if app != APP {
            return Err(ARQUIVO);
        }
    }
    let journal: String = db
        .query_row("PRAGMA journal_mode=WAL", [], |r| r.get(0))
        .map_err(|_| ARQUIVO)?;
    if journal != "wal" {
        return Err(ARQUIVO);
    }
    Ok(db)
}

pub fn verificar(db: &Connection) -> Resposta {
    let ok: String = db
        .query_row("PRAGMA integrity_check", [], |r| r.get(0))
        .map_err(|_| ARQUIVO)?;
    let violacoes: i64 = db
        .query_row("SELECT count(*) FROM pragma_foreign_key_check", [], |r| {
            r.get(0)
        })
        .map_err(|_| ARQUIVO)?;
    if ok != "ok" || violacoes > 0 {
        return Err(ARQUIVO);
    }
    Ok(())
}

pub fn migrar(db: &mut Connection, antes: impl FnOnce(&Connection) -> Resposta) -> Resposta {
    let versao = db
        .query_row("PRAGMA user_version", [], |r| r.get::<_, u32>(0))
        .map_err(|_| ARQUIVO)? as usize;
    if versao > MIGRACOES.len() {
        return Err(
            "Esta cópia exige uma versão mais recente do aplicativo. Atualize antes de abrir.",
        );
    }
    if versao == MIGRACOES.len() {
        return Ok(());
    }
    if versao > 0 {
        antes(db)?;
    }
    let tx = db.transaction().map_err(|_| ARQUIVO)?;
    for sql in &MIGRACOES[versao..] {
        tx.execute_batch(sql).map_err(|_| ARQUIVO)?;
    }
    tx.pragma_update(None, "application_id", APP)
        .map_err(|_| ARQUIVO)?;
    tx.pragma_update(None, "user_version", MIGRACOES.len() as i64)
        .map_err(|_| ARQUIVO)?;
    tx.commit().map_err(|_| ARQUIVO)
}

// Somente dados da aplicação podem passar pela ponte com a interface.
fn autorizar(ctx: AuthContext<'_>) -> Authorization {
    use AuthAction::*;
    let valido = match ctx.action {
        Select | Recursive | Transaction { .. } => true,
        Read { table_name, .. }
        | Insert { table_name }
        | Delete { table_name }
        | Update { table_name, .. } => !table_name.to_ascii_lowercase().starts_with("sqlite_"),
        Function { function_name } => matches!(
            function_name.to_ascii_lowercase().as_str(),
            "coalesce"
                | "ifnull"
                | "nullif"
                | "iif"
                | "count"
                | "min"
                | "max"
                | "sum"
                | "abs"
                | "round"
                | "total"
                | "length"
                | "trim"
                | "lower"
                | "upper"
                | "substr"
                | "substring"
                | "replace"
                | "date"
                | "datetime"
                | "time"
                | "strftime"
                | "unixepoch"
                | "julianday"
                | "last_insert_rowid"
                | "changes"
                | "like"
                | "glob"
                | "instr"
                | "group_concat"
                | "printf"
                | "json_valid"
                | "json_extract"
                | "json"
                | "typeof"
                | "row_number"
        ),
        _ => false,
    };
    if valido {
        Authorization::Allow
    } else {
        Authorization::Deny
    }
}

#[derive(Deserialize)]
#[serde(untagged)]
pub enum Parametro {
    Texto(String),
    Inteiro(i64),
    Vazio(()),
}
impl From<Parametro> for Sql {
    fn from(valor: Parametro) -> Sql {
        match valor {
            Parametro::Inteiro(n) => Sql::Integer(n),
            Parametro::Texto(s) => Sql::Text(s),
            Parametro::Vazio(_) => Sql::Null,
        }
    }
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Comando {
    pub sql: String,
    pub params: Vec<Parametro>,
}

fn validar(sql: &str, tipos: &[&str]) -> Resposta {
    let tipo = sql
        .split_whitespace()
        .next()
        .unwrap_or("")
        .to_ascii_uppercase();
    if sql.len() > 250_000
        || !tipos.contains(&tipo.as_str())
        || sql.trim_end().trim_end_matches(';').contains(';')
    {
        return Err(OPERACAO);
    }
    Ok(())
}

fn restrito<T>(
    db: &mut Connection,
    acao: impl FnOnce(&mut Connection) -> Resulta<T>,
) -> Resulta<T> {
    db.authorizer(Some(autorizar)).map_err(|_| OPERACAO)?;
    let resultado = acao(db);
    db.authorizer(None::<fn(AuthContext<'_>) -> Authorization>)
        .map_err(|_| OPERACAO)?;
    resultado
}

pub fn consultar(db: &mut Connection, sql: &str, params: Vec<Parametro>) -> Resulta<Vec<Value>> {
    validar(sql, &["SELECT", "WITH"])?;
    restrito(db, |db| {
        let mut stmt = db.prepare(sql).map_err(|_| OPERACAO)?;
        if !stmt.readonly() {
            return Err(OPERACAO);
        }
        let colunas = stmt.column_names().map(str::to_owned).collect::<Vec<_>>();
        let mut linhas = stmt
            .query(params_from_iter(params.into_iter().map(Sql::from)))
            .map_err(|_| OPERACAO)?;
        let mut resultado = vec![];
        while let Some(linha) = linhas.next().map_err(|_| OPERACAO)? {
            let mut objeto = Map::new();
            for (i, coluna) in colunas.iter().enumerate() {
                let valor = match linha.get::<_, Sql>(i).map_err(|_| OPERACAO)? {
                    Sql::Null => Value::Null,
                    Sql::Integer(n) => n.into(),
                    Sql::Text(s) => s.into(),
                    Sql::Real(n) => n.into(),
                    Sql::Blob(_) => return Err(OPERACAO),
                };
                objeto.insert(coluna.clone(), valor);
            }
            resultado.push(Value::Object(objeto));
        }
        Ok(resultado)
    })
}

pub fn executar(db: &mut Connection, comandos: Vec<Comando>) -> Resposta {
    restrito(db, |db| {
        let tx = db.transaction().map_err(|_| OPERACAO)?;
        for cmd in comandos {
            validar(&cmd.sql, &["INSERT", "UPDATE", "DELETE", "WITH", "REPLACE"])?;
            tx.execute(
                &cmd.sql,
                params_from_iter(cmd.params.into_iter().map(Sql::from)),
            )
            .map_err(|_| OPERACAO)?;
        }
        tx.commit().map_err(|_| OPERACAO)
    })
}

#[cfg(test)]
mod testes {
    use super::*;
    #[test]
    fn vacuum_preserva_cifra() {
        let raiz = std::env::temp_dir().join(format!("sencia-{}", rand::random::<u64>()));
        std::fs::create_dir(&raiz).unwrap();
        let pasta = raiz.join("copia");
        std::fs::create_dir(&pasta).unwrap();
        let chave = Chave::new(crate::chaves::aleatorio());
        let mut db = conectar(&raiz, &chave, true).unwrap();
        migrar(&mut db, |_| Ok(())).unwrap();
        executar(
            &mut db,
            vec![Comando {
                sql: "INSERT INTO pacientes(nome) VALUES (?)".into(),
                params: vec![Parametro::Texto("Pessoa de teste".into())],
            }],
        )
        .unwrap();
        db.execute("VACUUM INTO ?1", [pasta.join(BANCO).to_str().unwrap()])
            .unwrap();
        drop(db);
        let teste = Connection::open(pasta.join(BANCO)).unwrap();
        assert!(
            teste
                .query_row("SELECT count(*) FROM pacientes", [], |r| r.get::<_, i64>(0))
                .is_err()
        );
        drop(teste);
        let mut db = conectar(&pasta, &chave, false).unwrap();
        verificar(&db).unwrap();
        assert_eq!(
            consultar(&mut db, "SELECT nome FROM pacientes", vec![]).unwrap()[0]["nome"],
            "Pessoa de teste"
        );
        drop(db);
        std::fs::remove_dir_all(raiz).unwrap();
    }

    #[test]
    fn ponte_grava_rascunho_e_pessoas_do_paciente() {
        let raiz = std::env::temp_dir().join(format!("sencia-ponte-{}", rand::random::<u64>()));
        std::fs::create_dir(&raiz).unwrap();
        let chave = Chave::new(crate::chaves::aleatorio());
        let mut db = conectar(&raiz, &chave, true).unwrap();
        migrar(&mut db, |_| Ok(())).unwrap();
        let comando = |sql: &str| Comando {
            sql: sql.into(),
            params: vec![],
        };
        executar(&mut db, vec![
            comando("INSERT INTO pacientes(nome) VALUES ('Teste')"),
            comando("INSERT INTO pessoas_paciente(id,paciente,nome,responsavel_legal) VALUES ('p',(SELECT max(id) FROM pacientes),'Mãe',1)"),
            comando("INSERT INTO pessoas_paciente(id,paciente,nome,telefone) VALUES ('p',1,'Mãe','1') ON CONFLICT(id) DO UPDATE SET telefone=iif(1,excluded.telefone,telefone),familiar=1 WHERE paciente=excluded.paciente"),
            comando("DELETE FROM pessoas_paciente WHERE paciente=1 AND familiar=1 AND id NOT IN ('p')"),
            comando("INSERT INTO rascunhos_registro(id,paciente,dados) VALUES('r',1,'{\"anotacoes\":\"a\"}') ON CONFLICT(id) DO UPDATE SET dados=excluded.dados WHERE paciente=excluded.paciente"),
        ])
        .unwrap();
        assert_eq!(
            consultar(
                &mut db,
                "SELECT telefone FROM pessoas_paciente WHERE responsavel_legal=1 AND familiar=1",
                vec![]
            )
            .unwrap()[0]["telefone"],
            "1"
        );
        assert_eq!(
            consultar(&mut db, "SELECT id FROM rascunhos_registro", vec![])
                .unwrap()
                .len(),
            1
        );
        drop(db);
        std::fs::remove_dir_all(raiz).unwrap();
    }

    #[test]
    fn ponte_grava_avaliacao_e_le_o_risco_atual() {
        let raiz = std::env::temp_dir().join(format!("sencia-risco-{}", rand::random::<u64>()));
        std::fs::create_dir(&raiz).unwrap();
        let chave = Chave::new(crate::chaves::aleatorio());
        let mut db = conectar(&raiz, &chave, true).unwrap();
        migrar(&mut db, |_| Ok(())).unwrap();
        let comando = |sql: &str| Comando {
            sql: sql.into(),
            params: vec![],
        };
        executar(&mut db, vec![
            comando("INSERT INTO pacientes(nome) VALUES ('Teste')"),
            comando("INSERT INTO anamneses(paciente,risco) VALUES(1,0) ON CONFLICT(paciente) DO UPDATE SET risco=excluded.risco"),
            comando("INSERT INTO anamneses(paciente,risco) VALUES(1,NULL) ON CONFLICT(paciente) DO UPDATE SET risco=excluded.risco"),
            comando("INSERT INTO avaliacoes_risco(paciente,data,nivel,conduta) VALUES(1,'2026-01-10','Alto','Retorno')"),
        ])
        .unwrap();
        let linhas = consultar(&mut db, "SELECT p.nome,k.risco,k.nivel FROM pacientes p LEFT JOIN risco_atual k ON k.paciente=p.id", vec![]).unwrap();
        assert_eq!(linhas[0]["risco"], 1);
        assert_eq!(linhas[0]["nivel"], "Alto");
        drop(db);
        std::fs::remove_dir_all(raiz).unwrap();
    }
}
