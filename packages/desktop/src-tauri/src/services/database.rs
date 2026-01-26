use sqlx::{sqlite::SqlitePool, Row};
use serde_json;
use crate::models::Profile;

pub async fn init_database() -> Result<SqlitePool, sqlx::Error> {
    let database_url = std::env::var("DATABASE_URL")
        .unwrap_or_else(|_| "sqlite:./data/app.db".to_string());
    
    let pool = SqlitePool::connect(&database_url).await?;
    
    // Run migrations
    sqlx::migrate!("./migrations").run(&pool).await?;
    
    Ok(pool)
}

pub async fn get_profiles(pool: &SqlitePool) -> Result<Vec<Profile>, sqlx::Error> {
    let rows = sqlx::query("SELECT id, name, config, createdAt, updatedAt FROM Profile")
        .fetch_all(pool)
        .await?;
    
    let profiles = rows
        .iter()
        .map(|row| Profile {
            id: row.get("id"),
            name: row.get("name"),
            config: serde_json::from_str(row.get::<String, _>("config").as_str())
                .unwrap_or(serde_json::Value::Null),
            created_at: row.get("createdAt"),
            updated_at: row.get("updatedAt"),
        })
        .collect();
    
    Ok(profiles)
}
