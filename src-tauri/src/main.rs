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

use tauri::Manager;
use tauri_plugin_fs::FsExt;

/// Without `/D`, the updater's NSIS setup installs into the folder stored in the registry.
fn update_installer_args() -> Result<Vec<String>, String> {
    if !cfg!(target_os = "windows") {
        return Ok(Vec::new());
    }
    let exe = std::env::current_exe().map_err(|error| error.to_string())?;
    let dir = exe.parent().ok_or("the executable path has no folder")?;
    let dir = dir.to_str().ok_or("the folder path is not valid Unicode")?;
    // NSIS requires /D last and unquoted.
    Ok(vec![format!("/D={dir}")])
}

fn main() {
    let update_installer_args = update_installer_args();

    let tauri_app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(
            tauri_plugin_updater::Builder::new()
                .installer_args(update_installer_args.clone().unwrap_or_default())
                .build(),
        )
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
        .setup(move |app| {
            // Extension packs unpack into the temp folder through the Rust zip commands.
            app.fs_scope().allow_directory(app.path().temp_dir()?, true)?;
            match update_installer_args {
                Ok(_) => updater::check_on_startup(app.handle()),
                Err(error) => {
                    log::error!("GUI self-update is off, the install folder is unknown: {error}")
                }
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while running tauri application");

    tauri_app.run(|_app_handle, _event| {});
}
