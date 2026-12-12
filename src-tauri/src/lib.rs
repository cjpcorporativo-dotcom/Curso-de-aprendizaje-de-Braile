/// Aplicación de escritorio: envuelve la exportación web estática de Expo (carpeta dist/).
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("error al iniciar Braille Universal");
}
