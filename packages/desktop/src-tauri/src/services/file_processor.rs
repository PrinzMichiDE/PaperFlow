use std::path::{Path, PathBuf};
use crate::services::pdf_processor::PdfProcessor;
use crate::services::duplicate_detector::DuplicateDetector;
use crate::services::ai_service::{AiService, AiModel};
use crate::services::zugferd_parser::ZugferdParser;
use crate::commands::profile::ProfileConfig;
use sqlx::SqlitePool;
use tracing::{info, warn, error};
use std::fs;

pub struct FileProcessor {
    duplicate_detector: DuplicateDetector,
}

impl FileProcessor {
    pub fn new(pool: SqlitePool) -> Self {
        Self {
            duplicate_detector: DuplicateDetector::new(pool),
        }
    }

    pub async fn process_file(
        &self,
        file_path: &Path,
        profile_config: &ProfileConfig,
        output_folder: &Path,
    ) -> Result<PathBuf, Box<dyn std::error::Error + Send + Sync>> {
        info!("Processing file: {:?}", file_path);

        // Check for duplicates
        let temp_output = output_folder.join("temp.pdf");
        if self.duplicate_detector.check_and_mark(file_path, temp_output.to_str().unwrap(), None).await? {
            warn!("Duplicate file detected, skipping: {:?}", file_path);
            return Err("Duplicate file".into());
        }

        // Extract PDF metadata
        let metadata = PdfProcessor::extract_metadata(file_path)?;

        // Check for ZUGFeRD
        let zugferd_data = if metadata.is_zugferd {
            ZugferdParser::parse(file_path).ok()
        } else {
            None
        };

        // Generate filename
        let filename = self.generate_filename(
            &metadata,
            zugferd_data.as_ref(),
            profile_config,
        ).await?;

        // Create output path based on folder structure
        let final_output_path = self.create_output_path(
            output_folder,
            &filename,
            &profile_config.folder_structure,
            &metadata,
        )?;

        // Ensure output directory exists
        if let Some(parent) = final_output_path.parent() {
            fs::create_dir_all(parent)?;
        }

        // Copy/move file
        fs::copy(file_path, &final_output_path)?;
        info!("File processed and saved to: {:?}", final_output_path);

        Ok(final_output_path)
    }

    async fn generate_filename(
        &self,
        metadata: &crate::services::pdf_processor::PdfMetadata,
        zugferd_data: Option<&crate::services::zugferd_parser::ZugferdData>,
        profile_config: &ProfileConfig,
    ) -> Result<String, Box<dyn std::error::Error + Send + Sync>> {
        // Use ZUGFeRD data if available
        let invoice_number = zugferd_data
            .and_then(|z| z.invoice_number.clone())
            .or_else(|| metadata.invoice_number.clone());
        
        let date = metadata.date.as_ref();

        // Build base filename
        let mut parts = Vec::new();
        
        if let Some(d) = date {
            parts.push(d.format("%Y-%m-%d").to_string());
        }
        
        if let Some(inv) = invoice_number {
            parts.push(inv);
        }
        
        if let Some(customer) = &metadata.customer_name {
            parts.push(customer.clone());
        }

        let separator = if profile_config.filename_separator == "-" { "-" } else { "_" };
        let base_name = parts.join(separator);

        // Use AI if configured
        if profile_config.ai_model != "none" && !base_name.is_empty() {
            let ai_model = self.create_ai_model(profile_config)?;
            match AiService::generate_filename(
                &ai_model,
                &metadata.text_content,
                metadata,
                profile_config.expert_prompt.as_deref(),
            ).await {
                Ok(ai_name) => {
                    // Sanitize AI-generated name
                    return Ok(self.sanitize_filename(&ai_name));
                }
                Err(e) => {
                    warn!("AI filename generation failed: {}, using fallback", e);
                }
            }
        }

        // Fallback to rule-based naming
        let filename = if base_name.is_empty() {
            "document".to_string()
        } else {
            base_name
        };

        Ok(format!("{}.pdf", self.sanitize_filename(&filename)))
    }

    fn create_ai_model(
        &self,
        config: &ProfileConfig,
    ) -> Result<AiModel, Box<dyn std::error::Error + Send + Sync>> {
        match config.ai_model.as_str() {
            "gpt-4o-mini" => {
                let api_key = config.api_key.as_ref()
                    .ok_or("API key required for OpenAI")?;
                Ok(AiModel::OpenAiGpt4oMini { api_key: api_key.clone() })
            }
            "ollama-local" => {
                Ok(AiModel::OllamaLocal {
                    base_url: std::env::var("OLLAMA_BASE_URL")
                        .unwrap_or_else(|_| "http://localhost:11434".to_string()),
                    model: "llama2".to_string(),
                })
            }
            "mistral-small" => {
                let api_key = config.api_key.as_ref()
                    .ok_or("API key required for Mistral")?;
                Ok(AiModel::MistralSmall { api_key: api_key.clone() })
            }
            _ => Err("Unknown AI model".into()),
        }
    }

    fn create_output_path(
        &self,
        base_folder: &Path,
        filename: &str,
        folder_structure: &str,
        metadata: &crate::services::pdf_processor::PdfMetadata,
    ) -> Result<PathBuf, Box<dyn std::error::Error + Send + Sync>> {
        let mut path = base_folder.to_path_buf();

        match folder_structure {
            "year" => {
                if let Some(date) = &metadata.date {
                    path.push(date.format("%Y").to_string());
                }
            }
            "year-month" => {
                if let Some(date) = &metadata.date {
                    path.push(date.format("%Y").to_string());
                    path.push(date.format("%m").to_string());
                }
            }
            _ => {}
        }

        path.push(filename);
        Ok(path)
    }

    fn sanitize_filename(&self, filename: &str) -> String {
        filename
            .chars()
            .map(|c| match c {
                '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
                _ => c,
            })
            .collect::<String>()
            .trim()
            .to_string()
    }
}
