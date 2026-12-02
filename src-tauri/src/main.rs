#![cfg_attr(
    all(not(debug_assertions), target_os = "windows"),
    windows_subsystem = "windows"
)]

mod constants;
mod file_support;
mod gui_config;
mod hash_utils;
mod logging;
mod run_program;
mod utils;
mod updater;
mod zip_support;

fn main() {
    let tauri_app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(logging::init()) // logging is loaded first, currently using INFO until set by config
        .plugin(gui_config::init())
        .plugin(zip_support::init())
        .plugin(tauri_plugin_upload::init())
        .invoke_handler(tauri::generate_handler![
            hash_utils::get_sha256_of_file,
            run_program::os_open_program,
            file_support::slashify,
            file_support::canonicalize,
            file_support::read_and_filter_dir,
            file_support::scan_file_for_bytes,
            file_support::read_file_bytes,
            file_support::open_extension_path
        ])
        .setup(|app| {
            updater::check_on_startup(app.handle());
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while running tauri application");

    tauri_app.run(|_app_handle, _event| {});
}
