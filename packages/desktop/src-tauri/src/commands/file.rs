use tauri::State;
use std::path::PathBuf;
use std::sync::Arc;
use tokio::sync::Mutex;
use crate::AppState;
use crate::services::file_watcher::{FileWatcher, FileEvent};
use crate::services::pdf_processor::PdfProcessor;
use crate::services::file_processor::FileProcessor;
use crate::commands::profile::{get_db_pool, ProfileConfig};
use sqlx::Row;
use tracing::{info, error};

#[tauri::command]
pub async fn start_file_monitoring(
    profile_id: String,
    watch_path: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut watcher_guard = state.file_watcher.lock().await;
    
    if watcher_guard.is_some() {
        return Err("File monitoring is already active".to_string());
    }

    let watch_path_buf = PathBuf::from(&watch_path);
    if !watch_path_buf.exists() {
        return Err(format!("Watch path does not exist: {}", watch_path));
    }

    let (event_tx, mut event_rx) = tokio::sync::mpsc::unbounded_channel::<FileEvent>();
    
    let mut watcher = FileWatcher::new(&watch_path_buf);
    watcher.start(event_tx).await
        .map_err(|e| format!("Failed to start file watcher: {}", e))?;

    *watcher_guard = Some(watcher);
    *state.current_profile_id.lock().await = Some(profile_id.clone());

    // Spawn task to process file events
    let profile_id_clone = profile_id.clone();
    let watch_path_clone = watch_path.clone();
    tokio::spawn(async move {
        while let Some(event) = event_rx.recv().await {
            info!("File event received: {:?}", event);
            
            // Wait a bit to ensure file is fully written
            tokio::time::sleep(tokio::time::Duration::from_secs(1)).await;
            
            // Process file
            if let Err(e) = process_file_event(&event, &profile_id_clone, &watch_path_clone).await {
                error!("Failed to process file event: {}", e);
            }
        }
    });

    Ok(())
}

async fn process_file_event(
    event: &FileEvent,
    profile_id: &str,
    _watch_path: &str,
) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    match event.kind {
        crate::services::file_watcher::FileEventKind::Created => {
            // Process new file
            process_pdf_file(
                event.path.to_str().unwrap_or("").to_string(),
                profile_id.to_string(),
            ).await?;
        }
        _ => {}
    }
    Ok(())
}

#[tauri::command]
pub async fn stop_file_monitoring(state: State<'_, AppState>) -> Result<(), String> {
    let mut watcher_guard = state.file_watcher.lock().await;
    
    if let Some(mut watcher) = watcher_guard.take() {
        watcher.stop();
    }
    
    *state.current_profile_id.lock().await = None;
    Ok(())
}

#[tauri::command]
pub async fn process_pdf_file(
    path: String,
    profile_id: String,
) -> Result<String, String> {
    let pdf_path = PathBuf::from(&path);
    
    if !pdf_path.exists() {
        return Err(format!("PDF file does not exist: {}", path));
    }

    // Get profile config
    let pool = get_db_pool().await.map_err(|e| e.to_string())?;
    let profile_row = sqlx::query("SELECT config FROM Profile WHERE id = ?")
        .bind(&profile_id)
        .fetch_optional(&*pool)
        .await
        .map_err(|e| format!("Failed to fetch profile: {}", e))?;
    
    let profile_config: ProfileConfig = if let Some(row) = profile_row {
        let config_str: String = row.get("config");
        serde_json::from_str(&config_str)
            .map_err(|e| format!("Failed to parse profile config: {}", e))?
    } else {
        return Err("Profile not found".to_string());
    };

    // Extract metadata
    let metadata = PdfProcessor::extract_metadata(&pdf_path)
        .map_err(|e| format!("Failed to extract PDF metadata: {}", e))?;

    // Process file
    let output_folder = PathBuf::from(&profile_config.output_folder);
    let processor = FileProcessor::new(pool);
    
    let output_path = processor.process_file(
        &pdf_path,
        &profile_config,
        &output_folder,
    ).await.map_err(|e| e.to_string())?;

    info!("Processed PDF: {:?} -> {:?}", pdf_path, output_path);
    Ok(output_path.to_str().unwrap_or("").to_string())
}
