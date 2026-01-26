use serde::{Deserialize, Serialize};
use crate::services::email_service::EmailService;

#[derive(Debug, Serialize, Deserialize)]
pub struct EmailConfig {
    pub server: String,
    pub port: u16,
    pub username: String,
    pub password: String,
    pub folder: String,
}

#[tauri::command]
pub async fn test_email_connection(config: EmailConfig) -> Result<bool, String> {
    let service = EmailService::new(
        config.server,
        config.port,
        config.username,
        config.password,
        config.folder,
    );

    service.test_connection()
        .await
        .map_err(|e| e.to_string())
}
