use serde::{Deserialize, Serialize};
use crate::models::Profile;
use sqlx::SqlitePool;
use std::sync::Arc;
use std::sync::OnceLock;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ProfileConfig {
    pub id: Option<String>,
    pub name: String,
    pub input_folder: String,
    pub output_folder: String,
    pub folder_structure: String,
    pub ai_model: String,
    pub api_key: Option<String>,
    pub date_format: String,
    pub filename_separator: String,
    pub expert_prompt: Option<String>,
}

// Global database pool - initialized on first use
static DB_POOL: OnceLock<tokio::sync::Mutex<Option<Arc<SqlitePool>>>> = OnceLock::new();

async fn get_db_pool() -> Result<Arc<SqlitePool>, String> {
    let pool_mutex = DB_POOL.get_or_init(|| tokio::sync::Mutex::new(None));
    let mut pool_guard = pool_mutex.lock().await;
    
    if let Some(pool) = pool_guard.as_ref() {
        return Ok(pool.clone());
    }
    
    // Initialize database
    let database_url = std::env::var("DATABASE_URL")
        .unwrap_or_else(|_| "sqlite:./data/app.db".to_string());
    
    let pool = SqlitePool::connect(&database_url)
        .await
        .map_err(|e| format!("Failed to connect to database: {}", e))?;
    
    // Run migrations
    sqlx::migrate!("./migrations")
        .run(&pool)
        .await
        .map_err(|e| format!("Migration failed: {}", e))?;
    
    let pool_arc = Arc::new(pool);
    *pool_guard = Some(pool_arc.clone());
    Ok(pool_arc)
}

#[tauri::command]
pub async fn get_profiles() -> Result<Vec<Profile>, String> {
    let pool = get_db_pool().await?;
    
    let rows = sqlx::query("SELECT id, name, config, createdAt, updatedAt FROM Profile")
        .fetch_all(&*pool)
        .await
        .map_err(|e| format!("Failed to fetch profiles: {}", e))?;
    
    let profiles: Result<Vec<Profile>, _> = rows
        .iter()
        .map(|row| {
            Ok(Profile {
                id: row.get("id"),
                name: row.get("name"),
                config: serde_json::from_str(row.get::<String, _>("config").as_str())
                    .unwrap_or(serde_json::Value::Null),
                created_at: row.get("createdAt"),
                updated_at: row.get("updatedAt"),
            })
        })
        .collect();
    
    profiles.map_err(|e: sqlx::Error| e.to_string())
}

#[tauri::command]
pub async fn save_profile(profile: ProfileConfig) -> Result<String, String> {
    let pool = get_db_pool().await?;
    let config_json = serde_json::to_string(&profile)
        .map_err(|e| format!("Failed to serialize profile: {}", e))?;
    
    let id = profile.id.unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
    
    sqlx::query(
        "INSERT INTO Profile (id, name, config, createdAt, updatedAt) 
         VALUES (?, ?, ?, datetime('now'), datetime('now'))
         ON CONFLICT(id) DO UPDATE SET 
         name = excluded.name, 
         config = excluded.config, 
         updatedAt = datetime('now')"
    )
    .bind(&id)
    .bind(&profile.name)
    .bind(&config_json)
    .execute(&*pool)
    .await
    .map_err(|e| format!("Failed to save profile: {}", e))?;
    
    Ok(id)
}

#[tauri::command]
pub async fn delete_profile(id: String) -> Result<(), String> {
    let pool = get_db_pool().await?;
    
    sqlx::query("DELETE FROM Profile WHERE id = ?")
        .bind(&id)
        .execute(&*pool)
        .await
        .map_err(|e| format!("Failed to delete profile: {}", e))?;
    
    Ok(())
}
