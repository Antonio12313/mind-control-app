use crate::{ARQUIVO, Resposta, Resulta, SENHA};
use argon2::{Algorithm, Argon2, Params, Version};
use chacha20poly1305::{KeyInit, XChaCha20Poly1305, XNonce, aead::Aead};
use rand::{RngCore, rngs::OsRng};
use serde::{Deserialize, Serialize};
use zeroize::Zeroizing;

pub type Chave = Zeroizing<[u8; 32]>;

pub fn aleatorio<const N: usize>() -> [u8; N] {
    let mut bytes = [0; N];
    OsRng.fill_bytes(&mut bytes);
    bytes
}

pub fn codigo() -> String {
    aleatorio::<20>()
        .as_chunks::<2>()
        .0
        .iter()
        .map(|b| format!("{:02X}{:02X}", b[0], b[1]))
        .collect::<Vec<_>>()
        .join("-")
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Chaves {
    versao: u8,
    senha: Protecao,
    recuperacao: Protecao,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(deny_unknown_fields)]
struct Protecao {
    sal: [u8; 16],
    nonce: [u8; 24],
    dados: Vec<u8>,
}

fn cifra(segredo: &str, sal: &[u8; 16]) -> Resulta<XChaCha20Poly1305> {
    if segredo.trim().is_empty() || segredo.len() > 1024 {
        return Err(SENHA);
    }
    let mut chave = Chave::default();
    let parametros = Params::new(64 * 1024, 3, 1, Some(32)).map_err(|_| ARQUIVO)?;
    Argon2::new(Algorithm::Argon2id, Version::V0x13, parametros)
        .hash_password_into(segredo.as_bytes(), sal, chave.as_mut())
        .map_err(|_| ARQUIVO)?;
    Ok(XChaCha20Poly1305::new((&*chave).into()))
}

impl Protecao {
    fn nova(segredo: &str, chave: &Chave) -> Resulta<Self> {
        let sal = aleatorio();
        let nonce = aleatorio();
        let dados = cifra(segredo, &sal)?
            .encrypt(XNonce::from_slice(&nonce), chave.as_ref())
            .map_err(|_| ARQUIVO)?;
        Ok(Self { sal, nonce, dados })
    }
    fn abrir(&self, segredo: &str) -> Resulta<Chave> {
        if self.dados.len() != 48 {
            return Err(ARQUIVO);
        }
        let bytes = Zeroizing::new(
            cifra(segredo, &self.sal)?
                .decrypt(XNonce::from_slice(&self.nonce), self.dados.as_ref())
                .map_err(|_| SENHA)?,
        );
        let mut chave = Chave::default();
        chave.copy_from_slice(&bytes);
        Ok(chave)
    }
}

impl Chaves {
    pub fn novas(senha: &str, codigo: &str, chave: &Chave) -> Resulta<Self> {
        Ok(Self {
            versao: 1,
            senha: Protecao::nova(senha, chave)?,
            recuperacao: Protecao::nova(codigo, chave)?,
        })
    }
    pub fn abrir(&self, segredo: &str, recuperar: bool) -> Resulta<Chave> {
        if self.versao != 1 {
            return Err(ARQUIVO);
        }
        if recuperar {
            let codigo = Zeroizing::new(segredo.trim().to_ascii_uppercase());
            self.recuperacao.abrir(&codigo)
        } else {
            self.senha.abrir(segredo)
        }
    }
    pub fn redefinir(&mut self, senha: &str, chave: &Chave) -> Resposta {
        self.senha = Protecao::nova(senha, chave)?;
        Ok(())
    }
}
