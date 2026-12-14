pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("Não foi possível abrir o aplicativo.");
}
