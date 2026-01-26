import pdfParse from 'pdf-parse';
import { promises as fs } from 'fs';
import { addLogEntry } from './ipc-handlers';

export interface PDFMetadata {
  title?: string;
  author?: string;
  subject?: string;
  creator?: string;
  producer?: string;
  creationDate?: Date;
  modificationDate?: Date;
  pages: number;
}

export interface ExtractedData {
  text: string;
  metadata: PDFMetadata;
  invoiceNumber?: string;
  date?: string;
  amount?: string;
}

/**
 * Extract text and metadata from PDF file
 */
export async function extractPDFData(filePath: string): Promise<ExtractedData> {
  try {
    const dataBuffer = await fs.readFile(filePath);
    const pdfData = await pdfParse(dataBuffer);

    const metadata: PDFMetadata = {
      title: pdfData.info?.Title,
      author: pdfData.info?.Author,
      subject: pdfData.info?.Subject,
      creator: pdfData.info?.Creator,
      producer: pdfData.info?.Producer,
      creationDate: pdfData.info?.CreationDate ? new Date(pdfData.info.CreationDate) : undefined,
      modificationDate: pdfData.info?.ModDate ? new Date(pdfData.info.ModDate) : undefined,
      pages: pdfData.numpages,
    };

    // Extract structured data using regex patterns
    const text = pdfData.text || '';
    const invoiceNumber = extractInvoiceNumber(text);
    const date = extractDate(text);
    const amount = extractAmount(text);

    await addLogEntry('info', 'PDF data extracted', {
      filePath,
      pages: metadata.pages,
      hasText: text.length > 0,
    });

    return {
      text,
      metadata,
      invoiceNumber,
      date,
      amount,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await addLogEntry('error', 'Failed to extract PDF data', {
      filePath,
      error: errorMessage,
    });
    throw error;
  }
}

/**
 * Extract invoice number from text using common patterns
 */
function extractInvoiceNumber(text: string): string | undefined {
  const patterns = [
    /(?:Rechnung|Invoice|Bill)[\s:]*#?\s*([A-Z0-9\-]+)/i,
    /(?:Rechnungsnummer|Invoice\s*Number|Bill\s*Number)[\s:]*([A-Z0-9\-]+)/i,
    /(?:Nr\.|No\.|#)[\s:]*([A-Z0-9\-]+)/i,
    /(?:RE|INV|BILL)[\s:]*([A-Z0-9\-]+)/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  return undefined;
}

/**
 * Extract date from text using common patterns
 */
function extractDate(text: string): string | undefined {
  const patterns = [
    /(?:Datum|Date)[\s:]*(\d{1,2}[.\-/]\d{1,2}[.\-/]\d{2,4})/i,
    /(\d{1,2}[.\-/]\d{1,2}[.\-/]\d{2,4})/,
    /(\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2})/,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  return undefined;
}

/**
 * Extract amount from text using common patterns
 */
function extractAmount(text: string): string | undefined {
  const patterns = [
    /(?:Betrag|Amount|Total|Summe)[\s:]*([\d.,]+\s*€|EUR|EUR[\s:]*[\d.,]+)/i,
    /([\d.,]+\s*€|EUR[\s:]*[\d.,]+)/i,
    /(?:Gesamt|Total)[\s:]*([\d.,]+)/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  return undefined;
}

/**
 * Check if PDF is scanned (has little or no text)
 */
export function isScannedPDF(text: string, threshold: number = 100): boolean {
  return text.trim().length < threshold;
}
