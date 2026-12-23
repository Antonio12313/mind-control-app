use crate::{Banco, Resposta, Resulta, acessar};
use serde::Serialize;
use std::time::Duration;
use tauri::{AppHandle, State};
use tauri_plugin_updater::{Update, UpdaterExt};

const CONSULTA: &str =
    "Não consegui procurar atualizações. Confira a internet e tente novamente em alguns minutos.";
const DOWNLOAD: &str =
    "Não consegui baixar a atualização. Confira a internet e tente novamente. Nada foi alterado.";
const INSTALACAO: &str =
    "Não consegui instalar a atualização. A versão atual continua funcionando.";

#[derive(Serialize)]
pub struct Novidade {
    versao: String,
    notas: Option<String>,
}

async fn buscar(app: &AppHandle) -> Resulta<Option<Update>> {
    app.updater_builder()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|_| CONSULTA)?
        .check()
        .await
        .map_err(|_| CONSULTA)
}

#[tauri::command]
pub fn versao(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
pub async fn procurar_atualizacao(app: AppHandle) -> Resulta<Option<Novidade>> {
    // The development build must never replace itself with a released version.
    if cfg!(debug_assertions) {
        return Ok(None);
    }
    Ok(buscar(&app).await?.map(|u| Novidade {
        versao: u.version,
        notas: u.body,
    }))
}

#[tauri::command]
pub async fn instalar_atualizacao(app: AppHandle, banco: State<'_, Banco>) -> Resposta {
    let mut nova = buscar(&app)
        .await?
        .ok_or("Você já está na versão mais recente.")?;
    nova.timeout = Some(Duration::from_secs(15 * 60));
    // The signature is verified here, before anything on disk changes.
    let pacote = nova
        .download(|_, _| {}, || {})
        .await
        .map_err(|_| DOWNLOAD)?;
    // Locking saves the pending backup. On Windows, install() ends the process.
    acessar(&banco)?.bloquear();
    nova.install(pacote).map_err(|_| INSTALACAO)?;
    // The new process must be able to take the single-instance lock.
    acessar(&banco)?.liberar_instancia();
    app.request_restart();
    Ok(())
}
