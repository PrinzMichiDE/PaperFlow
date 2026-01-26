use std::path::{Path, PathBuf};
use pdf_extract::extract_text;
use regex::Regex;
use chrono::{NaiveDate, DateTime, Utc};
use tracing::{info, warn};

#[derive(Debug, Clone)]
pub struct PdfMetadata {
    pub text_content: String,
    pub invoice_number: Option<String>,
    pub date: Option<NaiveDate>,
    pub customer_name: Option<String>,
    pub amount: Option<f64>,
    pub is_zugferd: bool,
}

pub struct PdfProcessor;

impl PdfProcessor {
    pub fn extract_text(path: &Path) -> Result<String, Box<dyn std::error::Error + Send + Sync>> {
        let text = extract_text(path)?;
        Ok(text)
    }

    pub fn extract_metadata(path: &Path) -> Result<PdfMetadata, Box<dyn std::error::Error + Send + Sync>> {
        let text = Self::extract_text(path)?;
        
        let invoice_number = Self::extract_invoice_number(&text);
        let date = Self::extract_date(&text);
        let customer_name = Self::extract_customer_name(&text);
        let amount = Self::extract_amount(&text);
        let is_zugferd = Self::is_zugferd(path)?;

        Ok(PdfMetadata {
            text_content: text,
            invoice_number,
            date,
            customer_name,
            amount,
            is_zugferd,
        })
    }

    fn extract_invoice_number(text: &str) -> Option<String> {
        // Common invoice number patterns
        let patterns = vec![
            r"(?i)rechnungsnummer[:\s]+([A-Z0-9\-]+)",
            r"(?i)invoice[:\s]+#?\s*([A-Z0-9\-]+)",
            r"(?i)rechnung[:\s]+([A-Z0-9\-]+)",
            r"(?i)rnr[:\s]+([A-Z0-9\-]+)",
            r"(?i)inv[:\s]+([A-Z0-9\-]+)",
        ];

        for pattern in patterns {
            if let Ok(regex) = Regex::new(pattern) {
                if let Some(captures) = regex.captures(text) {
                    if let Some(invoice_num) = captures.get(1) {
                        return Some(invoice_num.as_str().to_string());
                    }
                }
            }
        }

        None
    }

    fn extract_date(text: &str) -> Option<NaiveDate> {
        // Common date patterns
        let patterns = vec![
            r"(\d{1,2})[./-](\d{1,2})[./-](\d{4})",  // DD.MM.YYYY or DD/MM/YYYY
            r"(\d{4})[./-](\d{1,2})[./-](\d{1,2})",  // YYYY-MM-DD
            r"(\d{1,2})[./-](\d{1,2})[./-](\d{2})",  // DD.MM.YY
        ];

        for pattern in patterns {
            if let Ok(regex) = Regex::new(pattern) {
                if let Some(captures) = regex.captures(text) {
                    let day = captures.get(1)?.as_str().parse::<u32>().ok()?;
                    let month = captures.get(2)?.as_str().parse::<u32>().ok()?;
                    let year = captures.get(3)?.as_str().parse::<i32>().ok()?;
                    
                    // Adjust 2-digit years
                    let year = if year < 100 {
                        if year > 50 { 1900 + year } else { 2000 + year }
                    } else {
                        year
                    };

                    if let Ok(date) = NaiveDate::from_ymd_opt(year, month, day) {
                        return Some(date);
                    }
                }
            }
        }

        None
    }

    fn extract_customer_name(text: &str) -> Option<String> {
        // Look for common patterns like "Rechnung an:", "Bill to:", etc.
        let patterns = vec![
            r"(?i)rechnung\s+an[:\s]+([A-ZÄÖÜ][a-zäöüß\s]+)",
            r"(?i)bill\s+to[:\s]+([A-Z][a-z\s]+)",
            r"(?i)kunde[:\s]+([A-ZÄÖÜ][a-zäöüß\s]+)",
            r"(?i)customer[:\s]+([A-Z][a-z\s]+)",
        ];

        for pattern in patterns {
            if let Ok(regex) = Regex::new(pattern) {
                if let Some(captures) = regex.captures(text) {
                    if let Some(name) = captures.get(1) {
                        return Some(name.as_str().trim().to_string());
                    }
                }
            }
        }

        None
    }

    fn extract_amount(text: &str) -> Option<f64> {
        // Look for total amount patterns
        let patterns = vec![
            r"(?i)gesamtbetrag[:\s]+([\d.,]+)",
            r"(?i)total[:\s]+([\d.,]+)",
            r"(?i)summe[:\s]+([\d.,]+)",
            r"(?i)€\s*([\d.,]+)",
            r"(?i)EUR\s*([\d.,]+)",
        ];

        for pattern in patterns {
            if let Ok(regex) = Regex::new(pattern) {
                if let Some(captures) = regex.captures(text) {
                    if let Some(amount_str) = captures.get(1) {
                        let amount_str = amount_str.as_str().replace(",", ".");
                        if let Ok(amount) = amount_str.parse::<f64>() {
                            return Some(amount);
                        }
                    }
                }
            }
        }

        None
    }

    fn is_zugferd(path: &Path) -> Result<bool, Box<dyn std::error::Error + Send + Sync>> {
        // Check if PDF contains ZUGFeRD metadata
        // This is a simplified check - full implementation would parse PDF structure
        let text = Self::extract_text(path)?;
        Ok(text.contains("ZUGFeRD") || text.contains("zugferd"))
    }
}
