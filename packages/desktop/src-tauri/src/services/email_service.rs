use async_imap::Session;
use async_native_tls::TlsConnector;
use std::path::PathBuf;
use tracing::{info, warn, error};

pub struct EmailService {
    server: String,
    port: u16,
    username: String,
    password: String,
    folder: String,
}

impl EmailService {
    pub fn new(server: String, port: u16, username: String, password: String, folder: String) -> Self {
        Self {
            server,
            port,
            username,
            password,
            folder,
        }
    }

    pub async fn connect(&self) -> Result<Session<TlsConnector>, Box<dyn std::error::Error + Send + Sync>> {
        let domain = &self.server;
        let tls = TlsConnector::new();
        
        let client = async_imap::connect((domain.as_str(), self.port), domain, &tls).await?;
        let mut session = client.login(&self.username, &self.password)
            .await
            .map_err(|(err, _)| err)?;

        session.select(&self.folder).await?;
        
        info!("Connected to IMAP server: {}:{}", self.server, self.port);
        Ok(session)
    }

    pub async fn fetch_pdf_attachments(
        &self,
        output_dir: &PathBuf,
    ) -> Result<Vec<PathBuf>, Box<dyn std::error::Error + Send + Sync>> {
        let mut session = self.connect().await?;
        let mut saved_files = Vec::new();

        // Search for unread messages
        let sequence_set = "1:*";
        let messages = session.fetch(sequence_set, "RFC822").await?;

        for message in messages.iter() {
            if let Some(body) = message.body() {
                if let Ok(email) = mail_parser::Message::parse(body) {
                    // Extract PDF attachments
                    for attachment in email.attachments() {
                        if let Some(filename) = attachment.filename() {
                            if filename.to_lowercase().ends_with(".pdf") {
                                let file_path = output_dir.join(filename);
                                
                                if let Err(e) = std::fs::write(&file_path, attachment.contents()) {
                                    error!("Failed to save attachment {}: {}", filename, e);
                                    continue;
                                }

                                info!("Saved PDF attachment: {:?}", file_path);
                                saved_files.push(file_path);
                            }
                        }
                    }
                }
            }
        }

        Ok(saved_files)
    }

    pub async fn test_connection(&self) -> Result<bool, Box<dyn std::error::Error + Send + Sync>> {
        match self.connect().await {
            Ok(_) => Ok(true),
            Err(e) => {
                error!("IMAP connection test failed: {}", e);
                Err(e)
            }
        }
    }
}
