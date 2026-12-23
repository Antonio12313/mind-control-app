mod atualizacao;
mod banco;
mod chaves;
mod cofre;
mod multiconta;

use banco::{Comando, Parametro};
use cofre::Destino;
use multiconta::{Conta, Gerenciador};
use rfd::{AsyncFileDialog, AsyncMessageDialog, MessageButtons, MessageDialogResult};
use std::{
    sync::{Arc, Mutex, MutexGuard},
    time::Duration,
};
use tauri::{Manager, State};
use zeroize::Zeroizing;

type Resulta<T> = Result<T, &'static str>;
type Resposta = Resulta<()>;
const ARQUIVO: &str = "Não foi possível ler ou gravar o banco. Confira se há espaço e se os arquivos estão completos.";
const SENHA: &str = "Senha ou código incorreto. Confira os dados e tente novamente.";
type Banco = Arc<Mutex<Gerenciador>>;

fn acessar(banco: &Banco) -> Resulta<MutexGuard<'_, Gerenciador>> {
    banco.lock().map_err(|_| ARQUIVO)
}

#[tauri::command]
fn situacao(banco: State<'_, Banco>) -> Resulta<Vec<Conta>> {
    Ok(acessar(&banco)?.listar())
}

#[tauri::command]
fn sessao_ativa(banco: State<'_, Banco>) -> Resulta<Option<Conta>> {
    Ok(acessar(&banco)?.sessao_ativa())
}

#[tauri::command]
fn contas(banco: State<'_, Banco>) -> Resulta<Vec<Conta>> {
    Ok(acessar(&banco)?.listar())
}

#[tauri::command]
async fn criar(
    banco: State<'_, Banco>,
    nome: String,
    usuario: String,
    senha: String,
) -> Resulta<String> {
    acessar(&banco)?.criar(&nome, &usuario, &Zeroizing::new(senha))
}

#[tauri::command]
async fn abrir(
    banco: State<'_, Banco>,
    conta: String,
    segredo: String,
    nova: Option<String>,
) -> Resposta {
    let nova = nova.map(Zeroizing::new);
    acessar(&banco)?.abrir(
        &conta,
        &Zeroizing::new(segredo),
        nova.as_ref().map(|v| v.as_str()),
    )
}

#[tauri::command]
async fn bloquear(banco: State<'_, Banco>) -> Resposta {
    acessar(&banco)?.bloquear();
    Ok(())
}

#[tauri::command]
fn conta_atual(banco: State<'_, Banco>) -> Resulta<Conta> {
    acessar(&banco)?.atual()
}

#[tauri::command]
async fn atualizar_conta(banco: State<'_, Banco>, nome: String, usuario: String) -> Resulta<Conta> {
    acessar(&banco)?.atualizar_conta(&nome, &usuario)
}

#[tauri::command]
async fn alterar_senha(banco: State<'_, Banco>, atual: String, nova: String) -> Resposta {
    let atual = Zeroizing::new(atual);
    let nova = Zeroizing::new(nova);
    acessar(&banco)?.alterar_senha(atual.as_str(), nova.as_str())
}

#[tauri::command]
async fn excluir_conta(banco: State<'_, Banco>, confirmacao: String, senha: String) -> Resposta {
    let senha = Zeroizing::new(senha);
    acessar(&banco)?.excluir_conta(&confirmacao, senha.as_str())
}

#[tauri::command]
async fn atividade(banco: State<'_, Banco>) -> Resposta {
    acessar(&banco)?.atividade()
}

#[tauri::command]
async fn tempo_bloqueio(banco: State<'_, Banco>) -> Resulta<u64> {
    let linhas = banco::consultar(
        acessar(&banco)?.banco()?,
        "SELECT tempo_bloqueio FROM configuracoes WHERE id=1",
        vec![],
    )?;
    Ok(linhas
        .first()
        .and_then(|linha| linha.get("tempo_bloqueio"))
        .and_then(|v| v.as_u64())
        .unwrap_or(10))
}

#[tauri::command]
async fn consultar(
    banco: State<'_, Banco>,
    sql: String,
    params: Vec<Parametro>,
) -> Resulta<Vec<serde_json::Value>> {
    banco::consultar(acessar(&banco)?.banco()?, &sql, params)
}

#[tauri::command]
async fn executar_transacao(banco: State<'_, Banco>, comandos: Vec<Comando>) -> Resposta {
    let mut cofre = acessar(&banco)?;
    banco::executar(cofre.banco()?, comandos)?;
    cofre.mudou();
    Ok(())
}

#[tauri::command]
async fn destino(banco: State<'_, Banco>) -> Resulta<Destino> {
    acessar(&banco)?.destino()
}

#[tauri::command]
async fn guardar(banco: State<'_, Banco>, escolher: bool) -> Resulta<Destino> {
    acessar(&banco)?.banco()?;
    let pasta = if escolher {
        let Some(p) = AsyncFileDialog::new()
            .set_title("Pasta para guardar as cópias")
            .pick_folder()
            .await
        else {
            return Err("Nenhuma pasta selecionada.");
        };
        Some(p.path().to_path_buf())
    } else {
        None
    };
    let mut contas = acessar(&banco)?;
    contas.banco()?;
    contas.guardar(pasta)?;
    contas.destino()
}

#[tauri::command]
async fn restaurar(
    banco: State<'_, Banco>,
    conta: Option<String>,
    segredo: String,
    recuperar: bool,
    nome: Option<String>,
    usuario: Option<String>,
) -> Resposta {
    let segredo = Zeroizing::new(segredo);
    let origem = AsyncFileDialog::new()
        .set_title("Abra a pasta sencia-… da cópia desejada")
        .pick_folder()
        .await
        .ok_or("Restauração cancelada.")?;
    let pasta_copia = origem
        .path()
        .file_name()
        .unwrap_or_default()
        .to_string_lossy();
    let texto = format!(
        "Abrir a cópia da pasta {pasta_copia}? Se já houver dados, o aplicativo guardará uma cópia local antes de substituí-los."
    );
    if AsyncMessageDialog::new()
        .set_title("Confirmar restauração")
        .set_description(texto)
        .set_buttons(MessageButtons::OkCancel)
        .show()
        .await
        != MessageDialogResult::Ok
    {
        return Err("Restauração cancelada.");
    }
    acessar(&banco)?.restaurar(
        conta.as_deref(),
        origem.path(),
        &segredo,
        recuperar,
        nome.as_deref(),
        usuario.as_deref(),
    )
}

async fn exportar(banco: &Banco, nome: &str, ext: &str, dados: &[u8]) -> Resulta<bool> {
    acessar(banco)?.banco()?;
    let Some(destino) = AsyncFileDialog::new()
        .set_file_name(nome)
        .add_filter(ext, [ext].as_slice())
        .save_file()
        .await
    else {
        return Ok(false);
    };
    let arquivo = destino.path();
    if !arquivo
        .extension()
        .is_some_and(|x| x.eq_ignore_ascii_case(ext))
    {
        return Err("Confira a extensão do arquivo escolhido.");
    }
    if arquivo.exists()
        && AsyncMessageDialog::new()
            .set_title("Substituir arquivo?")
            .set_description("O conteúdo antigo será substituído.")
            .set_buttons(MessageButtons::OkCancel)
            .show()
            .await
            != MessageDialogResult::Ok
    {
        return Ok(false);
    }
    acessar(banco)?.banco()?;
    std::fs::write(arquivo, dados)
        .map_err(|_| "Não consegui salvar o arquivo. Escolha outra pasta.")?;
    Ok(true)
}
#[tauri::command]
async fn confirmar(mensagem: String) -> Resulta<bool> {
    Ok(AsyncMessageDialog::new()
        .set_title("Confirmar")
        .set_description(mensagem)
        .set_buttons(MessageButtons::OkCancel)
        .show()
        .await
        == MessageDialogResult::Ok)
}
#[tauri::command]
async fn exportar_csv(banco: State<'_, Banco>, conteudo: String) -> Resulta<bool> {
    exportar(&banco, "financeiro.csv", "csv", conteudo.as_bytes()).await
}
#[tauri::command]
async fn exportar_pdf(
    app: tauri::AppHandle,
    banco: State<'_, Banco>,
    bytes: Vec<u8>,
) -> Resulta<String> {
    if !bytes.starts_with(b"%PDF-") {
        return Err("PDF inválido. Gere o arquivo novamente.");
    }
    acessar(&banco)?.banco()?;
    let pasta = app
        .path()
        .download_dir()
        .or_else(|_| app.path().document_dir())
        .map_err(|_| "Não consegui encontrar a pasta Downloads ou Documentos.")?;
    std::fs::create_dir_all(&pasta)
        .map_err(|_| "Não consegui acessar a pasta de destino do PDF.")?;
    let instante = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();
    let arquivo = pasta.join(format!("sencia-prontuario-{instante}.pdf"));
    std::fs::write(&arquivo, bytes)
        .map_err(|_| "Não consegui salvar o PDF. Confira o espaço em disco e as permissões.")?;
    Ok(arquivo.to_string_lossy().to_string())
}

/// Resizes the page itself, so the narrow layout also reacts to the zoom.
#[tauri::command]
fn zoom(janela: tauri::WebviewWindow, porcentagem: u16) -> Resposta {
    janela
        .set_zoom(f64::from(porcentagem.clamp(50, 200)) / 100.0)
        .map_err(|_| "Não consegui mudar o tamanho da tela.")
}

fn vigiar(banco: &Banco) {
    let fraco = Arc::downgrade(banco);
    std::thread::spawn(move || {
        let mut tentativa = 0;
        loop {
            std::thread::sleep(Duration::from_secs(5));
            let Some(banco) = fraco.upgrade() else { break };
            let Ok(mut contas) = acessar(&banco) else {
                break;
            };
            if contas.expirada() {
                contas.bloquear();
            }
            let agora = cofre::agora();
            if contas.precisa_copia() && agora.saturating_sub(tentativa) >= 3600 {
                tentativa = agora;
                contas.guardar_automatico();
            }
        }
    });
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            let raiz = app
                .path()
                .app_local_data_dir()?
                .join(if cfg!(debug_assertions) {
                    "desenvolvimento"
                } else {
                    "dados"
                });
            let cofre = match Gerenciador::novo(raiz) {
                Ok(c) => c,
                Err(e) => {
                    rfd::MessageDialog::new()
                        .set_title("Sencia Clínica")
                        .set_description(e)
                        .show();
                    app.handle().exit(1);
                    return Ok(());
                }
            };
            let banco = Arc::new(Mutex::new(cofre));
            vigiar(&banco);
            app.manage(banco);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            situacao,
            sessao_ativa,
            contas,
            criar,
            abrir,
            bloquear,
            conta_atual,
            atualizar_conta,
            excluir_conta,
            alterar_senha,
            atividade,
            tempo_bloqueio,
            consultar,
            executar_transacao,
            destino,
            guardar,
            restaurar,
            confirmar,
            zoom,
            exportar_csv,
            exportar_pdf,
            atualizacao::versao,
            atualizacao::procurar_atualizacao,
            atualizacao::instalar_atualizacao
        ])
        .build(tauri::generate_context!())
        .expect("Não foi possível abrir o aplicativo.")
        .run(|app, evento| {
            if matches!(
                evento,
                tauri::RunEvent::ExitRequested { .. }
                    | tauri::RunEvent::WindowEvent {
                        event: tauri::WindowEvent::CloseRequested { .. },
                        ..
                    }
            ) && let Some(banco) = app.try_state::<Banco>()
                && let Ok(mut cofre) = acessar(&banco)
            {
                cofre.bloquear();
            }
        });
}
