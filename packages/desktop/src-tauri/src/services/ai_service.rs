use serde::{Deserialize, Serialize};
use tracing::{info, warn, error};

#[derive(Debug, Clone)]
pub enum AiModel {
    OpenAiGpt4oMini { api_key: String },
    OllamaLocal { base_url: String, model: String },
    MistralSmall { api_key: String },
}

#[derive(Debug, Serialize, Deserialize)]
struct OpenAiRequest {
    model: String,
    messages: Vec<OpenAiMessage>,
    temperature: f32,
    max_tokens: Option<u32>,
}

#[derive(Debug, Serialize, Deserialize)]
struct OpenAiMessage {
    role: String,
    content: String,
}

#[derive(Debug, Serialize, Deserialize)]
struct OpenAiResponse {
    choices: Vec<OpenAiChoice>,
}

#[derive(Debug, Serialize, Deserialize)]
struct OpenAiChoice {
    message: OpenAiMessage,
}

pub struct AiService;

impl AiService {
    pub async fn generate_filename(
        model: &AiModel,
        pdf_text: &str,
        metadata: &crate::services::pdf_processor::PdfMetadata,
        custom_prompt: Option<&str>,
    ) -> Result<String, Box<dyn std::error::Error + Send + Sync>> {
        match model {
            AiModel::OpenAiGpt4oMini { api_key } => {
                Self::generate_with_openai(api_key, pdf_text, metadata, custom_prompt).await
            }
            AiModel::OllamaLocal { base_url, model } => {
                Self::generate_with_ollama(base_url, model, pdf_text, metadata, custom_prompt).await
            }
            AiModel::MistralSmall { api_key } => {
                Self::generate_with_mistral(api_key, pdf_text, metadata, custom_prompt).await
            }
        }
    }

    async fn generate_with_openai(
        api_key: &str,
        pdf_text: &str,
        metadata: &crate::services::pdf_processor::PdfMetadata,
        custom_prompt: Option<&str>,
    ) -> Result<String, Box<dyn std::error::Error + Send + Sync>> {
        let prompt = custom_prompt.unwrap_or(
            "Erstelle einen aussagekräftigen Dateinamen für dieses PDF-Dokument. \
            Der Dateiname sollte enthalten: Datum (falls vorhanden), Rechnungsnummer (falls vorhanden), \
            Kundename oder Dokumenttyp. Format: YYYY-MM-DD_Rechnungsnummer_Kunde.pdf \
            Antworte nur mit dem Dateinamen, ohne Erklärung."
        );

        let system_message = "Du bist ein Assistent, der aussagekräftige Dateinamen für PDF-Dokumente erstellt.";
        let user_message = format!(
            "{}\n\nDokumentinhalt (Auszug):\n{}\n\nMetadaten:\n- Rechnungsnummer: {:?}\n- Datum: {:?}\n- Kunde: {:?}",
            prompt,
            &pdf_text.chars().take(2000).collect::<String>(),
            metadata.invoice_number,
            metadata.date,
            metadata.customer_name
        );

        let request = OpenAiRequest {
            model: "gpt-4o-mini".to_string(),
            messages: vec![
                OpenAiMessage {
                    role: "system".to_string(),
                    content: system_message.to_string(),
                },
                OpenAiMessage {
                    role: "user".to_string(),
                    content: user_message,
                },
            ],
            temperature: 0.3,
            max_tokens: Some(100),
        };

        let client = reqwest::Client::new();
        let response = client
            .post("https://api.openai.com/v1/chat/completions")
            .header("Authorization", format!("Bearer {}", api_key))
            .header("Content-Type", "application/json")
            .json(&request)
            .send()
            .await?;

        if !response.status().is_success() {
            let error_text = response.text().await?;
            error!("OpenAI API error: {}", error_text);
            return Err(format!("OpenAI API error: {}", error_text).into());
        }

        let openai_response: OpenAiResponse = response.json().await?;
        let filename = openai_response
            .choices
            .first()
            .and_then(|c| Some(c.message.content.trim().to_string()))
            .ok_or("No response from OpenAI")?;

        info!("Generated filename with OpenAI: {}", filename);
        Ok(filename)
    }

    async fn generate_with_ollama(
        base_url: &str,
        model: &str,
        pdf_text: &str,
        metadata: &crate::services::pdf_processor::PdfMetadata,
        custom_prompt: Option<&str>,
    ) -> Result<String, Box<dyn std::error::Error + Send + Sync>> {
        let prompt = custom_prompt.unwrap_or(
            "Erstelle einen aussagekräftigen Dateinamen für dieses PDF-Dokument."
        );

        let full_prompt = format!(
            "{}\n\nDokumentinhalt:\n{}\n\nMetadaten:\n- Rechnungsnummer: {:?}\n- Datum: {:?}\n- Kunde: {:?}\n\nAntworte nur mit dem Dateinamen.",
            prompt,
            &pdf_text.chars().take(2000).collect::<String>(),
            metadata.invoice_number,
            metadata.date,
            metadata.customer_name
        );

        #[derive(Serialize)]
        struct OllamaRequest {
            model: String,
            prompt: String,
            stream: bool,
        }

        let client = reqwest::Client::new();
        let response = client
            .post(&format!("{}/api/generate", base_url))
            .json(&OllamaRequest {
                model: model.to_string(),
                prompt: full_prompt,
                stream: false,
            })
            .send()
            .await?;

        if !response.status().is_success() {
            let error_text = response.text().await?;
            error!("Ollama API error: {}", error_text);
            return Err(format!("Ollama API error: {}", error_text).into());
        }

        #[derive(Deserialize)]
        struct OllamaResponse {
            response: String,
        }

        let ollama_response: OllamaResponse = response.json().await?;
        let filename = ollama_response.response.trim().to_string();

        info!("Generated filename with Ollama: {}", filename);
        Ok(filename)
    }

    async fn generate_with_mistral(
        api_key: &str,
        pdf_text: &str,
        metadata: &crate::services::pdf_processor::PdfMetadata,
        custom_prompt: Option<&str>,
    ) -> Result<String, Box<dyn std::error::Error + Send + Sync>> {
        // Similar to OpenAI implementation
        warn!("Mistral integration pending");
        Ok(format!("{}_{}.pdf", 
            metadata.date.map(|d| d.format("%Y-%m-%d").to_string()).unwrap_or_default(),
            metadata.invoice_number.as_deref().unwrap_or("document")
        ))
    }

    pub async fn test_connection(model: &AiModel) -> Result<bool, Box<dyn std::error::Error + Send + Sync>> {
        match model {
            AiModel::OpenAiGpt4oMini { api_key } => {
                let client = reqwest::Client::new();
                let response = client
                    .get("https://api.openai.com/v1/models")
                    .header("Authorization", format!("Bearer {}", api_key))
                    .send()
                    .await?;
                Ok(response.status().is_success())
            }
            AiModel::OllamaLocal { base_url, .. } => {
                let client = reqwest::Client::new();
                let response = client
                    .get(&format!("{}/api/tags", base_url))
                    .send()
                    .await?;
                Ok(response.status().is_success())
            }
            AiModel::MistralSmall { .. } => {
                // TODO: Implement Mistral connection test
                Ok(true)
            }
        }
    }
}
