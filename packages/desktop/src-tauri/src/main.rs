// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod services;
mod models;

use tauri::Manager;
use std::sync::Arc;
use tokio::sync::Mutex;
use services::file_watcher::FileWatcher;

struct AppState {
    file_watcher: Arc<Mutex<Option<FileWatcher>>>,
    current_profile_id: Arc<Mutex<Option<String>>>,
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            // Initialize logging with custom layer
            let (logger, _rx) = services::logger::AppLogger::new();
            let logger_arc = Arc::new(logger);
            
            tracing_subscriber::registry()
                .with(tracing_subscriber::fmt::layer())
                .with(services::logger::LogLayer::new(logger_arc.clone()))
                .init();
            
            // Setup app state
            app.manage(AppState {
                file_watcher: Arc::new(Mutex::new(None)),
                current_profile_id: Arc::new(Mutex::new(None)),
            });
            
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::profile::get_profiles,
            commands::profile::save_profile,
            commands::profile::delete_profile,
            commands::file::start_file_monitoring,
            commands::file::stop_file_monitoring,
            commands::file::process_pdf_file,
            commands::log::get_logs,
            commands::log::export_logs,
            commands::email::test_email_connection,
            commands::ai::test_ai_connection,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
