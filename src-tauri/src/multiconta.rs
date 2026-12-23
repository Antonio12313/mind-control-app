use crate::{
    ARQUIVO, Resposta, Resulta,
    cofre::{self, Cofre},
};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::{
    fs::{self, File},
    io::Write,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

const INDICE: &str = "contas.json";
const BLOQUEADO: &str = "Abra o aplicativo com a sua senha e tente novamente.";

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Conta {
    pub id: String,
    pub nome: String,
    pub usuario: String,
}

#[derive(Default, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Indice {
    contas: Vec<Conta>,
}

fn agora() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}

fn novo_id() -> String {
    format!("conta-{:010}-{:016x}", agora(), rand::random::<u64>())
}

fn ler_indice(arquivo: &Path) -> Resulta<Indice> {
    if !arquivo.exists() {
        return Ok(Indice::default());
    }
    let bytes = fs::read(arquivo).map_err(|_| ARQUIVO)?;
    serde_json::from_slice(&bytes).map_err(|_| ARQUIVO)
}

fn gravar_indice(arquivo: &Path, indice: &Indice) -> Resposta {
    let temp = arquivo.with_extension(format!("{}.tmp", rand::random::<u64>()));
    let mut f = File::create_new(&temp).map_err(|_| ARQUIVO)?;
    f.write_all(&serde_json::to_vec(indice).map_err(|_| ARQUIVO)?)
        .and_then(|_| f.sync_all())
        .map_err(|_| ARQUIVO)?;
    drop(f);
    fs::rename(&temp, arquivo).map_err(|_| ARQUIVO)
}

fn validar_conta(
    nome: &str,
    usuario: &str,
    contas: &[Conta],
    ignorar: Option<&str>,
) -> Resulta<(String, String)> {
    let nome = nome.trim();
    let usuario = usuario.trim();
    if nome.is_empty() || nome.chars().count() > 120 {
        return Err("Informe o nome da conta.");
    }
    if usuario.is_empty() || usuario.chars().count() > 60 {
        return Err("Informe um nome de usuário de até 60 caracteres.");
    }
    if !usuario
        .chars()
        .all(|c| c.is_alphanumeric() || matches!(c, '.' | '_' | '-' | '@'))
    {
        return Err("Use letras, números, ponto, hífen, sublinhado ou @ no usuário.");
    }
    if contas
        .iter()
        .any(|c| ignorar != Some(c.id.as_str()) && c.usuario.eq_ignore_ascii_case(usuario))
    {
        return Err("Este usuário já existe. Escolha outro.");
    }
    Ok((nome.into(), usuario.into()))
}

pub struct Gerenciador {
    raiz: PathBuf,
    instancia: File,
    indice: Indice,
    ativa: Option<(String, Cofre)>,
}

impl Gerenciador {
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

        let contas = raiz.join("contas");
        fs::create_dir_all(&contas).map_err(|_| ARQUIVO)?;
        let mut indice = ler_indice(&raiz.join(INDICE))?;

        // Converte a instalação antiga de uma única conta sem perder os dados.
        let legado = raiz.join("atual");
        let principal = contas.join("principal");
        if legado.exists() && !principal.exists() {
            fs::create_dir_all(&principal).map_err(|_| ARQUIVO)?;
            for nome in ["atual", "anterior", "seguranca", "destino.json"] {
                let origem = raiz.join(nome);
                if origem.exists() {
                    fs::rename(&origem, principal.join(nome)).map_err(|_| ARQUIVO)?;
                }
            }
            if !indice.contas.iter().any(|c| c.id == "principal") {
                indice.contas.insert(
                    0,
                    Conta {
                        id: "principal".into(),
                        nome: "Principal".into(),
                        usuario: "principal".into(),
                    },
                );
                gravar_indice(&raiz.join(INDICE), &indice)?;
            }
        }

        Ok(Self {
            raiz,
            instancia,
            indice,
            ativa: None,
        })
    }

    fn pasta(&self, id: &str) -> PathBuf {
        self.raiz.join("contas").join(id)
    }

    pub fn listar(&self) -> Vec<Conta> {
        self.indice.contas.clone()
    }

    pub fn criar(&mut self, nome: &str, usuario: &str, senha: &str) -> Resulta<String> {
        let (nome, usuario) = validar_conta(nome, usuario, &self.indice.contas, None)?;

        self.bloquear();
        let id = novo_id();
        let pasta = self.pasta(&id);
        let mut cofre = Cofre::novo(pasta.clone())?;
        let codigo = match cofre.criar(senha) {
            Ok(c) => c,
            Err(e) => {
                drop(cofre);
                let _ = fs::remove_dir_all(&pasta);
                return Err(e);
            }
        };
        self.indice.contas.push(Conta {
            id: id.clone(),
            nome,
            usuario,
        });
        if let Err(e) = gravar_indice(&self.raiz.join(INDICE), &self.indice) {
            self.indice.contas.retain(|c| c.id != id);
            drop(cofre);
            let _ = fs::remove_dir_all(&pasta);
            return Err(e);
        }
        self.ativa = Some((id, cofre));
        Ok(codigo)
    }

    pub fn abrir(&mut self, conta: &str, segredo: &str, nova: Option<&str>) -> Resposta {
        let alvo = self
            .indice
            .contas
            .iter()
            .find(|c| c.id == conta)
            .cloned()
            .ok_or("Conta não encontrada. Atualize a lista de contas.")?;
        self.bloquear();
        let mut cofre = Cofre::novo(self.pasta(&alvo.id))?;
        cofre.abrir(segredo, nova)?;
        self.ativa = Some((alvo.id, cofre));
        Ok(())
    }

    pub fn bloquear(&mut self) {
        if let Some((_, mut cofre)) = self.ativa.take() {
            cofre.bloquear();
        }
    }

    pub fn liberar_instancia(&self) {
        let _ = self.instancia.unlock();
    }

    pub fn atual(&self) -> Resulta<Conta> {
        let id = self
            .ativa
            .as_ref()
            .map(|(id, _)| id.as_str())
            .ok_or(BLOQUEADO)?;
        self.indice
            .contas
            .iter()
            .find(|c| c.id == id)
            .cloned()
            .ok_or("Conta não encontrada. Atualize a lista de contas.")
    }

    pub fn sessao_ativa(&mut self) -> Option<Conta> {
        if self.expirada() {
            self.bloquear();
            return None;
        }
        self.atual().ok()
    }

    pub fn atualizar_conta(&mut self, nome: &str, usuario: &str) -> Resulta<Conta> {
        self.banco()?;
        let id = self
            .ativa
            .as_ref()
            .map(|(id, _)| id.clone())
            .ok_or(BLOQUEADO)?;
        let (nome, usuario) = validar_conta(nome, usuario, &self.indice.contas, Some(&id))?;
        let pos = self
            .indice
            .contas
            .iter()
            .position(|c| c.id == id)
            .ok_or("Conta não encontrada. Atualize a lista de contas.")?;
        let anterior = self.indice.contas[pos].clone();
        self.indice.contas[pos] = Conta {
            id: id.clone(),
            nome,
            usuario,
        };
        if let Err(e) = gravar_indice(&self.raiz.join(INDICE), &self.indice) {
            self.indice.contas[pos] = anterior;
            return Err(e);
        }
        Ok(self.indice.contas[pos].clone())
    }

    pub fn excluir_conta(&mut self, confirmacao: &str, senha: &str) -> Resposta {
        self.banco()?;
        let id = self
            .ativa
            .as_ref()
            .map(|(id, _)| id.clone())
            .ok_or(BLOQUEADO)?;
        let usuario_atual = self
            .indice
            .contas
            .iter()
            .find(|c| c.id == id)
            .map(|c| c.usuario.clone())
            .ok_or("Conta não encontrada.")?;
        if confirmacao.trim() != usuario_atual {
            return Err("Digite o nome de usuário exatamente como está cadastrado.");
        }
        self.ativa
            .as_ref()
            .ok_or(BLOQUEADO)?
            .1
            .conferir_senha(senha)?;
        let (id, cofre) = self.ativa.take().ok_or(BLOQUEADO)?;
        drop(cofre);
        let pasta = self.pasta(&id);
        let lixeira = self
            .raiz
            .join("contas")
            .join(format!(".excluindo-{id}-{:016x}", rand::random::<u64>()));
        if pasta.exists() && fs::rename(&pasta, &lixeira).is_err() {
            let _ = self.abrir(&id, senha, None);
            return Err("Não foi possível excluir os dados da conta.");
        }
        let Some(pos) = self.indice.contas.iter().position(|c| c.id == id) else {
            if lixeira.exists() {
                let _ = fs::rename(&lixeira, &pasta);
            }
            return Err("Conta não encontrada.");
        };
        let removida = self.indice.contas.remove(pos);
        if let Err(e) = gravar_indice(&self.raiz.join(INDICE), &self.indice) {
            self.indice.contas.insert(pos, removida);
            if lixeira.exists() {
                let _ = fs::rename(&lixeira, &pasta);
            }
            let _ = self.abrir(&id, senha, None);
            return Err(e);
        }
        let _ = fs::remove_dir_all(&lixeira);
        Ok(())
    }

    pub fn expirada(&self) -> bool {
        self.ativa.as_ref().is_some_and(|(_, c)| c.expirada())
    }

    pub fn banco(&mut self) -> Resulta<&mut Connection> {
        if self.expirada() {
            self.bloquear();
        }
        self.ativa
            .as_mut()
            .map(|(_, c)| c)
            .ok_or(BLOQUEADO)?
            .banco()
    }

    pub fn atividade(&mut self) -> Resposta {
        if self.expirada() {
            self.bloquear();
            return Err(BLOQUEADO);
        }
        self.ativa
            .as_mut()
            .map(|(_, c)| c)
            .ok_or(BLOQUEADO)?
            .atividade()
    }

    pub fn mudou(&mut self) {
        if let Some((_, c)) = self.ativa.as_mut() {
            c.mudou();
        }
    }

    pub fn alterar_senha(&mut self, atual: &str, nova: &str) -> Resposta {
        self.ativa
            .as_mut()
            .map(|(_, c)| c)
            .ok_or(BLOQUEADO)?
            .alterar_senha(atual, nova)
    }

    pub fn destino(&mut self) -> Resulta<cofre::Destino> {
        let cofre = self.ativa.as_mut().map(|(_, c)| c).ok_or(BLOQUEADO)?;
        cofre.banco()?;
        Ok(cofre.destino.clone())
    }

    pub fn guardar(&mut self, pasta: Option<PathBuf>) -> Resposta {
        self.ativa
            .as_mut()
            .map(|(_, c)| c)
            .ok_or(BLOQUEADO)?
            .guardar(pasta)
    }

    pub fn restaurar(
        &mut self,
        conta: Option<&str>,
        origem: &Path,
        segredo: &str,
        recuperar: bool,
        nome: Option<&str>,
        usuario: Option<&str>,
    ) -> Resposta {
        if let Some(id) = conta {
            let alvo = self
                .indice
                .contas
                .iter()
                .find(|c| c.id == id)
                .ok_or("Conta não encontrada.")?;
            if !self
                .ativa
                .as_ref()
                .is_some_and(|(ativa, _)| ativa == &alvo.id)
            {
                return Err("Entre na conta para restaurar uma cópia.");
            }
            let cofre = self.ativa.as_mut().map(|(_, c)| c).ok_or(BLOQUEADO)?;
            cofre.restaurar(origem, segredo, recuperar)?;
            self.ativa = None;
            return Ok(());
        }

        if self.ativa.is_some() {
            let cofre = self.ativa.as_mut().map(|(_, c)| c).ok_or(BLOQUEADO)?;
            cofre.restaurar(origem, segredo, recuperar)?;
            self.ativa = None;
            return Ok(());
        }

        let (nome, usuario) = validar_conta(
            nome.unwrap_or(""),
            usuario.unwrap_or(""),
            &self.indice.contas,
            None,
        )?;
        let id = novo_id();
        let pasta = self.pasta(&id);
        let mut cofre = Cofre::novo(pasta.clone())?;
        if let Err(e) = cofre.restaurar(origem, segredo, recuperar) {
            drop(cofre);
            let _ = fs::remove_dir_all(&pasta);
            return Err(e);
        }
        drop(cofre);
        self.indice.contas.push(Conta { id, nome, usuario });
        if let Err(e) = gravar_indice(&self.raiz.join(INDICE), &self.indice) {
            self.indice.contas.pop();
            let _ = fs::remove_dir_all(&pasta);
            return Err(e);
        }
        Ok(())
    }

    pub fn precisa_copia(&self) -> bool {
        self.ativa.as_ref().is_some_and(|(_, c)| {
            c.aberta()
                && c.destino.pasta.is_some()
                && agora().saturating_sub(c.destino.ultima.unwrap_or_default()) >= 86400
        })
    }

    pub fn guardar_automatico(&mut self) {
        if let Some((_, cofre)) = self.ativa.as_mut() {
            let _ = cofre.guardar(None);
        }
    }
}

impl Drop for Gerenciador {
    fn drop(&mut self) {
        self.bloquear();
    }
}

#[cfg(test)]
mod testes {
    use super::*;
    use crate::banco::{Comando, consultar, executar};

    fn inserir_paciente(g: &mut Gerenciador, nome: &str) {
        inserir_no_banco(g.banco().unwrap(), nome);
    }

    fn inserir_no_banco(db: &mut rusqlite::Connection, nome: &str) {
        executar(
            db,
            vec![Comando {
                sql: "INSERT INTO pacientes(nome) VALUES (?)".into(),
                params: vec![crate::banco::Parametro::Texto(nome.into())],
            }],
        )
        .unwrap();
    }

    #[test]
    fn migra_a_conta_unica_antiga_sem_perder_dados() {
        let raiz = std::env::temp_dir().join(format!("legado-{}", rand::random::<u64>()));
        {
            let mut c = crate::cofre::Cofre::novo(raiz.clone()).unwrap();
            c.criar("senha-antiga").unwrap();
            inserir_no_banco(c.banco().unwrap(), "Paciente antigo");
        }
        let mut g = Gerenciador::novo(raiz.clone()).unwrap();
        assert_eq!(g.listar().len(), 1);
        assert_eq!(g.listar()[0].id, "principal");
        g.abrir("principal", "senha-antiga", None).unwrap();
        let linhas = consultar(g.banco().unwrap(), "SELECT nome FROM pacientes", vec![]).unwrap();
        assert_eq!(linhas[0]["nome"], "Paciente antigo");
        drop(g);
        let _ = fs::remove_dir_all(raiz);
    }

    #[test]
    fn separa_dados_entre_contas_e_exige_a_senha_certa() {
        let raiz = std::env::temp_dir().join(format!("contas-{}", rand::random::<u64>()));
        let mut g = Gerenciador::novo(raiz.clone()).unwrap();
        let code1 = g.criar("Ana", "ana", "senha-ana").unwrap();
        assert!(code1.len() > 10);
        inserir_paciente(&mut g, "Paciente da Ana");
        g.bloquear();

        g.criar("Bruno", "bruno", "senha-bruno").unwrap();
        inserir_paciente(&mut g, "Paciente do Bruno");
        g.bloquear();
        assert_eq!(g.listar().len(), 2);

        let ana = g.listar().into_iter().find(|c| c.usuario == "ana").unwrap();
        assert!(g.abrir(&ana.id, "errada", None).is_err());
        g.abrir(&ana.id, "senha-ana", None).unwrap();
        let linhas = consultar(g.banco().unwrap(), "SELECT nome FROM pacientes", vec![]).unwrap();
        assert_eq!(linhas.len(), 1);
        assert_eq!(linhas[0]["nome"], "Paciente da Ana");
        g.bloquear();

        let bruno = g
            .listar()
            .into_iter()
            .find(|c| c.usuario == "bruno")
            .unwrap();
        g.abrir(&bruno.id, "senha-bruno", None).unwrap();
        let linhas = consultar(g.banco().unwrap(), "SELECT nome FROM pacientes", vec![]).unwrap();
        assert_eq!(linhas.len(), 1);
        assert_eq!(linhas[0]["nome"], "Paciente do Bruno");
        drop(g);
        let _ = fs::remove_dir_all(raiz);
    }

    #[test]
    fn atualiza_e_exclui_somente_a_conta_ativa_com_validacoes() {
        let raiz = std::env::temp_dir().join(format!("conta-ativa-{}", rand::random::<u64>()));
        let mut g = Gerenciador::novo(raiz.clone()).unwrap();
        g.criar("Ana", "ana", "senha-ana").unwrap();
        let atualizada = g.atualizar_conta("Dra. Ana", "ana.silva").unwrap();
        assert_eq!(atualizada.nome, "Dra. Ana");
        assert_eq!(atualizada.usuario, "ana.silva");
        assert_eq!(g.atual().unwrap().usuario, "ana.silva");
        assert_eq!(g.sessao_ativa().unwrap().usuario, "ana.silva");

        g.criar("Bruno", "bruno", "senha-bruno").unwrap();
        assert!(
            g.atualizar_conta("Bruno", "ANA.SILVA")
                .unwrap_err()
                .contains("já existe")
        );
        let mesmo_nome = g.atualizar_conta("Dra. Ana", "bruno2").unwrap();
        assert_eq!(mesmo_nome.nome, "Dra. Ana");
        assert!(g.atualizar_conta("Bruno", "com espaço").is_err());

        assert!(g.excluir_conta("errado", "senha-bruno").is_err());
        assert!(g.excluir_conta("bruno2", "errada").is_err());
        g.excluir_conta("bruno2", "senha-bruno").unwrap();
        assert_eq!(g.listar().len(), 1);
        assert_eq!(g.listar()[0].usuario, "ana.silva");
        assert!(g.atual().is_err());
        assert!(g.sessao_ativa().is_none());
        let ana = g.listar()[0].id.clone();
        g.abrir(&ana, "senha-ana", None).unwrap();
        drop(g);
        let _ = fs::remove_dir_all(raiz);
    }

    #[test]
    fn restaura_conta_nova_com_nome_e_usuario_escolhidos() {
        let raiz = std::env::temp_dir().join(format!("restaura-conta-{}", rand::random::<u64>()));
        let backup = raiz.join("backup");
        fs::create_dir_all(&backup).unwrap();
        let mut origem = Gerenciador::novo(raiz.join("origem")).unwrap();
        origem.criar("Origem", "origem", "senha-origem").unwrap();
        inserir_paciente(&mut origem, "Paciente restaurado");
        origem.guardar(Some(backup.clone())).unwrap();
        let id_origem = origem.listar()[0].id.clone();
        drop(origem);
        let copia = fs::read_dir(backup.join("contas").join(id_origem))
            .unwrap()
            .next()
            .unwrap()
            .unwrap()
            .path();

        let mut destino = Gerenciador::novo(raiz.join("destino")).unwrap();
        destino
            .criar("Existente", "existente", "senha-existente")
            .unwrap();
        destino.bloquear();
        assert!(
            destino
                .restaurar(None, &copia, "senha-origem", false, None, None)
                .is_err()
        );
        assert!(
            destino
                .restaurar(
                    None,
                    &copia,
                    "senha-origem",
                    false,
                    Some("Nova"),
                    Some("EXISTENTE"),
                )
                .is_err()
        );
        destino
            .restaurar(
                None,
                &copia,
                "senha-origem",
                false,
                Some("Nova"),
                Some("nova.usuario"),
            )
            .unwrap();
        let nova = destino
            .listar()
            .into_iter()
            .find(|c| c.usuario == "nova.usuario")
            .unwrap();
        assert_eq!(nova.nome, "Nova");
        destino.abrir(&nova.id, "senha-origem", None).unwrap();
        let linhas = consultar(
            destino.banco().unwrap(),
            "SELECT nome FROM pacientes",
            vec![],
        )
        .unwrap();
        assert_eq!(linhas[0]["nome"], "Paciente restaurado");
        drop(destino);
        let _ = fs::remove_dir_all(raiz);
    }
}
