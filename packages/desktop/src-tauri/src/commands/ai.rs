use crate::services::ai_service::{AiService, AiModel};

#[tauri::command]
pub async fn test_ai_connection(
    model_type: String,
    api_key: Option<String>,
    base_url: Option<String>,
) -> Result<bool, String> {
    let model = match model_type.as_str() {
        "gpt-4o-mini" => {
            let key = api_key.ok_or("API key required for OpenAI")?;
            AiModel::OpenAiGpt4oMini { api_key: key }
        }
        "ollama-local" => {
            let url = base_url.unwrap_or_else(|| "http://localhost:11434".to_string());
            AiModel::OllamaLocal {
                base_url: url,
                model: "llama2".to_string(),
            }
        }
        _ => return Err("Unknown model type".to_string()),
    };

    AiService::test_connection(&model)
        .await
        .map_err(|e| e.to_string())
}
