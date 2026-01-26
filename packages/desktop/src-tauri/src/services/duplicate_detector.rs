use std::path::Path;
use sha2::{Sha256, Digest};
use std::fs::File;
use std::io::Read;
use sqlx::SqlitePool;
use tracing::{info, warn};

pub struct DuplicateDetector {
    pool: SqlitePool,
}

impl DuplicateDetector {
    pub fn new(pool: SqlitePool) -> Self {
        Self { pool }
    }

    pub async fn calculate_hash(path: &Path) -> Result<String, Box<dyn std::error::Error + Send + Sync>> {
        let mut file = File::open(path)?;
        let mut hasher = Sha256::new();
        let mut buffer = vec![0u8; 8192];

        loop {
            let bytes_read = file.read(&mut buffer)?;
            if bytes_read == 0 {
                break;
            }
            hasher.update(&buffer[..bytes_read]);
        }

        let hash = hasher.finalize();
        Ok(format!("{:x}", hash))
    }

    pub async fn is_duplicate(
        &self,
        file_hash: &str,
    ) -> Result<bool, Box<dyn std::error::Error + Send + Sync>> {
        let result = sqlx::query_scalar::<_, i64>(
            "SELECT COUNT(*) FROM ProcessedFile WHERE fileHash = ?"
        )
        .bind(file_hash)
        .fetch_one(&self.pool)
        .await?;

        Ok(result > 0)
    }

    pub async fn mark_as_processed(
        &self,
        file_hash: &str,
        original_path: &str,
        new_path: &str,
        profile_id: Option<&str>,
    ) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
        let id = uuid::Uuid::new_v4().to_string();
        
        sqlx::query(
            "INSERT INTO ProcessedFile (id, fileHash, originalPath, newPath, profileId) VALUES (?, ?, ?, ?, ?)"
        )
        .bind(&id)
        .bind(file_hash)
        .bind(original_path)
        .bind(new_path)
        .bind(profile_id)
        .execute(&self.pool)
        .await?;

        info!("Marked file as processed: {}", file_hash);
        Ok(())
    }

    pub async fn check_and_mark(
        &self,
        path: &Path,
        new_path: &str,
        profile_id: Option<&str>,
    ) -> Result<bool, Box<dyn std::error::Error + Send + Sync>> {
        let file_hash = Self::calculate_hash(path).await?;
        
        if self.is_duplicate(&file_hash).await? {
            warn!("Duplicate file detected: {:?}", path);
            return Ok(true);
        }

        self.mark_as_processed(
            &file_hash,
            path.to_str().unwrap_or(""),
            new_path,
            profile_id,
        ).await?;

        Ok(false)
    }
}
