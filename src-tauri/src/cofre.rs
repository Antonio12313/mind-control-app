use crate::{
    ARQUIVO, Resposta, Resulta,
    banco::{self, BANCO},
    chaves::{self, Chave, Chaves},
};
use rusqlite::Connection;
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use std::{
    fs::{self, File},
    io::{Read, Write},
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

const CHAVES: &str = "chaves.json";
const PREFS: &str = "destino.json";
const COPIA: &str = "Não consegui guardar a cópia. Confira o acesso à pasta e o espaço disponível.";
pub const BLOQUEADO: &str = "Abra o aplicativo com a sua senha e tente novamente.";
pub const EXPIRACAO: u64 = 600;

pub fn agora() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}
fn identificador() -> String {
    format!("sencia-{:010}-{:016x}", agora(), rand::random::<u64>())
}

fn ler<T: DeserializeOwned>(arquivo: &Path) -> Resulta<T> {
    let mut bytes = Vec::new();
    File::open(arquivo)
        .and_then(|f| f.take(16385).read_to_end(&mut bytes))
        .map_err(|_| ARQUIVO)?;
    if bytes.len() > 16384 {
        return Err(ARQUIVO);
    }
    serde_json::from_slice(&bytes).map_err(|_| ARQUIVO)
}
fn gravar<T: Serialize>(arquivo: &Path, dados: &T) -> Resposta {
    let temp = arquivo.with_extension(identificador());
    let mut f = File::create_new(&temp).map_err(|_| ARQUIVO)?;
    f.write_all(&serde_json::to_vec(dados).map_err(|_| ARQUIVO)?)
        .and_then(|_| f.sync_all())
        .map_err(|_| ARQUIVO)?;
    drop(f);
    fs::rename(temp, arquivo).map_err(|_| ARQUIVO)
}

struct Preparacao(PathBuf);
impl Preparacao {
    fn criar(raiz: &Path) -> Resulta<Self> {
        let pasta = raiz.join(format!(".preparando-{}", identificador()));
        fs::create_dir(&pasta).map_err(|_| ARQUIVO)?;
        Ok(Self(pasta))
    }
    fn publicar(self, destino: &Path) -> Resposta {
        fs::rename(&self.0, destino).map_err(|_| ARQUIVO)
    }
}
impl Drop for Preparacao {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn reter(destino: &Path) -> Resposta {
    let mut copias = Vec::new();
    for entrada in fs::read_dir(destino).map_err(|_| COPIA)? {
        let entrada = entrada.map_err(|_| COPIA)?;
        let nome = entrada.file_name();
        let nome = nome.to_string_lossy();
        let Some((data, id)) = nome.strip_prefix("sencia-").and_then(|s| s.split_once('-')) else {
            continue;
        };
        if data.len() != 10
            || !data.bytes().all(|b| b.is_ascii_digit())
            || id.len() != 16
            || !id.bytes().all(|b| b.is_ascii_hexdigit())
        {
            continue;
        }
        let pasta = entrada.path();
        if entrada.file_type().map_err(|_| COPIA)?.is_dir()
            && pasta.join(CHAVES).is_file()
            && pasta.join(BANCO).is_file()
        {
            copias.push(pasta);
        }
    }
    copias.sort_unstable();
    for pasta in copias.iter().rev().skip(30) {
        // Nunca remover arquivos alheios, mesmo em uma pasta de cópia.
        if fs::read_dir(pasta).map_err(|_| COPIA)?.count() == 2 {
            fs::remove_file(pasta.join(BANCO))
                .and_then(|_| fs::remove_file(pasta.join(CHAVES)))
                .and_then(|_| fs::remove_dir(pasta))
                .map_err(|_| COPIA)?;
        }
    }
    Ok(())
}

fn copiar(db: &Connection, chave: &Chave, chaves: &Chaves, destino: &Path) -> Resposta {
    let temp = Preparacao::criar(destino)?;
    let arquivo = temp.0.join(BANCO);
    db.execute("VACUUM INTO ?1", [arquivo.to_str().ok_or(COPIA)?])
        .map_err(|_| COPIA)?;
    gravar(&temp.0.join(CHAVES), chaves)?;
    banco::verificar(&banco::conectar(&temp.0, chave, false)?)?;
    temp.publicar(&destino.join(identificador()))?;
    reter(destino)
}

#[derive(Default, Serialize, Deserialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Destino {
    pub pasta: Option<PathBuf>,
    pub ultima: Option<u64>,
    pub falha: bool,
}

pub struct Sessao {
    pub db: Connection,
    chave: Chave,
    chaves: Chaves,
    atividade: u64,
    alterado: bool,
    expiracao: u64,
}

fn expiracao(db: &Connection) -> u64 {
    db.query_row(
        "SELECT tempo_bloqueio FROM configuracoes WHERE id=1",
        [],
        |r| r.get::<_, i64>(0),
    )
    .ok()
    .filter(|minutos| (1..=120).contains(minutos))
    .map(|minutos| minutos as u64 * 60)
    .unwrap_or(EXPIRACAO)
}

pub struct Cofre {
    raiz: PathBuf,
    _instancia: File,
    sessao: Option<Sessao>,
    pub destino: Destino,
}

impl Cofre {
    pub fn novo(raiz: PathBuf) -> Resulta<Self> {
        fs::create_dir_all(&raiz).map_err(|_| ARQUIVO)?;
        let instancia = File::options()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .open(raiz.join("instancia"))
            .map_err(|_| ARQUIVO)?;
        instancia
            .try_lock()
            .map_err(|_| "O aplicativo já está aberto. Use a janela que está em execução.")?;
        if !raiz.join("atual").exists() && raiz.join("anterior").exists() {
            fs::rename(raiz.join("anterior"), raiz.join("atual")).map_err(|_| ARQUIVO)?;
        }
        let destino = ler(&raiz.join(PREFS)).unwrap_or_default();
        Ok(Self {
            raiz,
            _instancia: instancia,
            sessao: None,
            destino,
        })
    }
    fn atual(&self) -> PathBuf {
        self.raiz.join("atual")
    }
    pub fn existe(&self) -> bool {
        self.atual().exists()
    }
    pub fn aberta(&self) -> bool {
        self.sessao.is_some()
    }
    pub fn expirada(&self) -> bool {
        self.sessao
            .as_ref()
            .is_some_and(|s| agora().abs_diff(s.atividade) >= s.expiracao)
    }
    pub fn banco(&mut self) -> Resulta<&mut Connection> {
        if let Some(s) = self.sessao.as_mut() {
            s.expiracao = expiracao(&s.db);
        }
        if self.expirada() {
            self.bloquear();
        }
        self.sessao.as_mut().map(|s| &mut s.db).ok_or(BLOQUEADO)
    }
    pub fn atividade(&mut self) -> Resposta {
        self.banco()?;
        self.sessao.as_mut().ok_or(BLOQUEADO)?.atividade = agora();
        Ok(())
    }
    pub fn alterar_senha(&mut self, atual: &str, nova: &str) -> Resposta {
        self.banco()?;
        if nova.trim().chars().count() < 6 {
            return Err("Use uma senha com pelo menos 6 caracteres.");
        }
        if nova.len() > 1024 {
            return Err("A senha é muito longa.");
        }
        let arquivo = self.atual().join(CHAVES);
        let sessao = self.sessao.as_mut().ok_or(BLOQUEADO)?;
        match sessao.chaves.abrir(atual, false) {
            Ok(chave) if chave.as_ref() == sessao.chave.as_ref() => {}
            _ => return Err("Senha atual incorreta."),
        }
        if atual == nova {
            return Err("Escolha uma senha diferente da atual.");
        }
        let anterior = sessao.chaves.clone();
        sessao.chaves.redefinir(nova, &sessao.chave)?;
        if let Err(e) = gravar(&arquivo, &sessao.chaves) {
            sessao.chaves = anterior;
            return Err(e);
        }
        sessao.alterado = true;
        Ok(())
    }
    pub fn conferir_senha(&self, senha: &str) -> Resposta {
        let sessao = self.sessao.as_ref().ok_or(BLOQUEADO)?;
        match sessao.chaves.abrir(senha, false) {
            Ok(chave) if chave.as_ref() == sessao.chave.as_ref() => Ok(()),
            _ => Err("Senha incorreta. Tente novamente."),
        }
    }
    pub fn mudou(&mut self) {
        if let Some(s) = self.sessao.as_mut() {
            s.alterado = true
        }
    }
    pub fn criar(&mut self, senha: &str) -> Resulta<String> {
        if self.existe() {
            return Err("Já existe um banco. Use a senha para entrar.");
        }
        let temp = Preparacao::criar(&self.raiz)?;
        let chave = Chave::new(chaves::aleatorio());
        let codigo = chaves::codigo();
        let chaves = Chaves::novas(senha, &codigo, &chave)?;
        gravar(&temp.0.join(CHAVES), &chaves)?;
        let mut db = banco::conectar(&temp.0, &chave, true)?;
        banco::migrar(&mut db, |_| Err(ARQUIVO))?;
        drop(db);
        temp.publicar(&self.atual())?;
        let db = banco::conectar(&self.atual(), &chave, false)?;
        let expiracao = expiracao(&db);
        self.sessao = Some(Sessao {
            db,
            chave,
            chaves,
            atividade: agora(),
            alterado: true,
            expiracao,
        });
        Ok(codigo)
    }
    fn seguranca(&self, db: &Connection, chave: &Chave, chaves: &Chaves) -> Resposta {
        let pasta = self.raiz.join("seguranca");
        fs::create_dir_all(&pasta).map_err(|_| COPIA)?;
        copiar(db, chave, chaves, &pasta)
    }
    pub fn abrir(&mut self, segredo: &str, nova: Option<&str>) -> Resposta {
        let local = self.atual();
        let mut chaves: Chaves = ler(&local.join(CHAVES))?;
        let chave = chaves.abrir(segredo, nova.is_some())?;
        let mut db = banco::conectar(&local, &chave, false)?;
        banco::migrar(&mut db, |db| self.seguranca(db, &chave, &chaves))?;
        if let Some(senha) = nova {
            chaves.redefinir(senha, &chave)?;
            gravar(&local.join(CHAVES), &chaves)?;
        }
        let expiracao = expiracao(&db);
        self.sessao = Some(Sessao {
            db,
            chave,
            chaves,
            atividade: agora(),
            alterado: true,
            expiracao,
        });
        Ok(())
    }
    fn pasta_copias(&self, raiz: &Path) -> PathBuf {
        let nome = self
            .raiz
            .file_name()
            .and_then(|n| n.to_str())
            .map(|nome| {
                nome.chars()
                    .map(|c| {
                        if c.is_ascii_alphanumeric() || matches!(c, '-' | '_') {
                            c
                        } else {
                            '_'
                        }
                    })
                    .collect::<String>()
            })
            .filter(|nome| !nome.is_empty())
            .unwrap_or_else(|| "conta".into());
        raiz.join("contas").join(nome)
    }
    pub fn guardar(&mut self, pasta: Option<PathBuf>) -> Resposta {
        let raiz = pasta
            .or_else(|| self.destino.pasta.clone())
            .ok_or("Escolha primeiro uma pasta para as cópias.")?;
        if !raiz.is_absolute() || raiz.starts_with(self.atual()) {
            return Err("Escolha uma pasta fora da área de dados do aplicativo.");
        }
        let pasta = self.pasta_copias(&raiz);
        let sessao = self.sessao.as_mut().ok_or(BLOQUEADO)?;
        if fs::create_dir_all(&pasta).is_err()
            || copiar(&sessao.db, &sessao.chave, &sessao.chaves, &pasta).is_err()
        {
            self.destino.falha = true;
            let _ = gravar(&self.raiz.join(PREFS), &self.destino);
            return Err(COPIA);
        }
        let destino = Destino {
            pasta: Some(raiz),
            ultima: Some(agora()),
            falha: false,
        };
        gravar(&self.raiz.join(PREFS), &destino)?;
        self.destino = destino;
        sessao.alterado = false;
        Ok(())
    }
    pub fn bloquear(&mut self) {
        if self.destino.pasta.is_some() && self.sessao.as_ref().is_some_and(|s| s.alterado) {
            let _ = self.guardar(None);
        }
        self.sessao = None;
    }
    pub fn restaurar(&mut self, origem: &Path, segredo: &str, recuperar: bool) -> Resposta {
        if self.existe() {
            self.banco()?;
        }
        let chaves: Chaves = ler(&origem.join(CHAVES))?;
        let chave = chaves.abrir(segredo, recuperar)?;
        let temp = Preparacao::criar(&self.raiz)?;
        fs::copy(origem.join(BANCO), temp.0.join(BANCO)).map_err(|_| ARQUIVO)?;
        gravar(&temp.0.join(CHAVES), &chaves)?;
        let mut db = banco::conectar(&temp.0, &chave, false)?;
        banco::verificar(&db)?;
        banco::migrar(&mut db, |db| self.seguranca(db, &chave, &chaves))?;
        drop(db);
        let atual = self.atual();
        let anterior = self.raiz.join("anterior");
        if let Some(s) = self.sessao.as_ref() {
            self.seguranca(&s.db, &s.chave, &s.chaves)?;
            self.sessao = None;
            fs::rename(&atual, &anterior).map_err(|_| ARQUIVO)?;
        }
        if let Err(e) = temp.publicar(&atual) {
            if anterior.exists() {
                fs::rename(&anterior, &atual).map_err(|_| ARQUIVO)?
            }
            return Err(e);
        }
        if anterior.exists() {
            let _ = fs::remove_dir_all(anterior);
        }
        self.destino.ultima = None;
        self.destino.falha = false;
        let _ = gravar(&self.raiz.join(PREFS), &self.destino);
        Ok(())
    }
}

#[cfg(test)]
mod testes {
    use super::*;
    use crate::banco::{Comando, consultar, executar};

    fn executar_sql(cofre: &mut Cofre, comandos: &[&str]) -> Resposta {
        executar(
            cofre.banco()?,
            comandos
                .iter()
                .map(|sql| Comando {
                    sql: sql.to_string(),
                    params: vec![],
                })
                .collect(),
        )
    }

    fn verificar_nome(cofre: &mut Cofre, nome: &str) {
        let linhas = consultar(
            cofre.banco().unwrap(),
            "SELECT nome FROM pacientes WHERE id=1",
            vec![],
        )
        .unwrap();
        assert_eq!(linhas[0]["nome"], nome);
    }

    fn primeira(pasta: &Path) -> PathBuf {
        fs::read_dir(pasta).unwrap().next().unwrap().unwrap().path()
    }

    #[test]
    fn recupera_e_restaura_sem_perder_estado_anterior() {
        let raiz = std::env::temp_dir().join(identificador());
        let destino = raiz.join("copias");
        fs::create_dir_all(&destino).unwrap();
        let mut c = Cofre::novo(raiz.join("dispositivo")).unwrap();
        assert!(c.banco().is_err());
        let codigo = c.criar("teste").unwrap();
        executar_sql(&mut c,&["INSERT INTO pacientes(nome) VALUES ('Antes'),('Outro')",
            "INSERT INTO sessoes(paciente,data,inicio) VALUES (1,'2026-01-01',480)",
            "INSERT INTO registros_sessao(paciente,sessao,data,demanda) VALUES(1,1,'2026-01-01','Exemplo')"]).unwrap();
        assert!(
            executar_sql(
                &mut c,
                &[
                    "UPDATE pacientes SET nome='Teste' WHERE id=1",
                    "UPDATE sessoes SET paciente=2 WHERE id=1"
                ]
            )
            .is_err()
        );
        verificar_nome(&mut c, "Antes");
        assert!(executar_sql(&mut c, &["DELETE FROM pacientes WHERE id=1"]).is_err());
        assert!(consultar(c.banco().unwrap(), "SELECT sqlcipher_export('a')", vec![]).is_err());
        assert!(executar_sql(&mut c, &["PRAGMA foreign_keys=OFF"]).is_err());
        c.guardar(Some(destino.clone())).unwrap();
        let copia = primeira(&destino.join("contas").join("dispositivo"));
        executar_sql(&mut c, &["UPDATE pacientes SET nome='Depois' WHERE id=1"]).unwrap();
        assert!(c.restaurar(&copia, "errada", false).is_err());
        verificar_nome(&mut c, "Depois");
        c.restaurar(&copia, "teste", false).unwrap();
        assert!(c.banco().is_err());
        c.abrir(&codigo, Some("nova")).unwrap();
        verificar_nome(&mut c, "Antes");
        c.sessao.as_mut().unwrap().atividade = agora() - EXPIRACAO;
        assert!(c.banco().is_err());
        assert!(c.abrir("teste", None).is_err());
        c.abrir("nova", None).unwrap();
        verificar_nome(&mut c, "Antes");
        let anterior = primeira(&c.raiz.join("seguranca"));
        let mut outro = Cofre::novo(raiz.join("outro")).unwrap();
        outro.restaurar(&anterior, &codigo, true).unwrap();
        outro.abrir("teste", None).unwrap();
        verificar_nome(&mut outro, "Depois");
        drop(c);
        drop(outro);
        fs::remove_dir_all(raiz).unwrap();
    }

    #[test]
    fn conserva_30_sem_tocar_em_arquivos_alheios() {
        let raiz = std::env::temp_dir().join(identificador());
        fs::create_dir(&raiz).unwrap();
        for i in 0..31 {
            let pasta = raiz.join(format!("sencia-{:010}-0000000000000000", i));
            fs::create_dir(&pasta).unwrap();
            File::create(pasta.join(BANCO)).unwrap();
            File::create(pasta.join(CHAVES)).unwrap();
        }
        let outro = raiz.join("sencia-alheio");
        fs::create_dir(&outro).unwrap();
        reter(&raiz).unwrap();
        assert!(outro.exists());
        assert_eq!(fs::read_dir(&raiz).unwrap().count(), 31);
        assert!(!raiz.join("sencia-0000000000-0000000000000000").exists());
        fs::remove_dir_all(raiz).unwrap();
    }

    #[test]
    fn separa_copias_por_conta_dentro_da_pasta_escolhida() {
        let raiz = std::env::temp_dir().join(identificador());
        let destino = raiz.join("copias");
        fs::create_dir_all(&destino).unwrap();
        let mut a = Cofre::novo(raiz.join("conta-a")).unwrap();
        a.criar("senha-a").unwrap();
        a.guardar(Some(destino.clone())).unwrap();
        let mut b = Cofre::novo(raiz.join("conta-b")).unwrap();
        b.criar("senha-b").unwrap();
        b.guardar(Some(destino.clone())).unwrap();
        assert_eq!(
            fs::read_dir(destino.join("contas").join("conta-a"))
                .unwrap()
                .count(),
            1
        );
        assert_eq!(
            fs::read_dir(destino.join("contas").join("conta-b"))
                .unwrap()
                .count(),
            1
        );
        assert_eq!(fs::read_dir(&destino).unwrap().count(), 1);
        drop(a);
        drop(b);
        fs::remove_dir_all(raiz).unwrap();
    }

    #[test]
    fn altera_senha_conferindo_atual_e_mantendo_recuperacao() {
        let raiz = std::env::temp_dir().join(identificador());
        let mut c = Cofre::novo(raiz.join("conta")).unwrap();
        let codigo = c.criar("senha-antiga").unwrap();
        assert!(
            c.alterar_senha("errada", "senha-nova")
                .unwrap_err()
                .contains("incorreta")
        );
        assert!(c.alterar_senha("senha-antiga", "curta").is_err());
        assert!(c.alterar_senha("senha-antiga", "senha-antiga").is_err());
        c.alterar_senha("senha-antiga", "senha-nova").unwrap();
        c.bloquear();
        assert!(c.abrir("senha-antiga", None).is_err());
        c.abrir("senha-nova", None).unwrap();
        c.bloquear();
        c.abrir(&codigo, Some("senha-recuperada")).unwrap();
        drop(c);
        fs::remove_dir_all(raiz).unwrap();
    }
}
