import { createWorker } from 'tesseract.js';
import { addLogEntry } from './ipc-handlers';
import type { BrowserWindow } from 'electron';

let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
let currentLanguages: string = '';

/**
 * Supported OCR languages
 */
export const OCR_LANGUAGES = {
  'deu': 'Deutsch',
  'eng': 'English',
  'fra': 'Français',
  'spa': 'Español',
  'ita': 'Italiano',
  'nld': 'Nederlands',
  'pol': 'Polski',
  'por': 'Português',
  'rus': 'Русский',
  'chi_sim': '中文 (简体)',
  'chi_tra': '中文 (繁體)',
  'jpn': '日本語',
  'kor': '한국어',
  'auto': 'Automatisch erkennen',
} as const;

/**
 * Get language code for Tesseract
 */
function getLanguageCode(languages: string[]): string {
  if (languages.length === 0) {
    return 'deu+eng'; // Default
  }
  if (languages.includes('auto')) {
    return 'deu+eng+fra+spa+ita+nld+pol+por+rus+chi_sim+chi_tra+jpn+kor'; // All languages for auto-detection
  }
  return languages.join('+');
}

/**
 * Initialize OCR worker with specified languages
 */
export async function initializeOCR(languages: string[] = ['deu', 'eng']): Promise<void> {
  const langCode = getLanguageCode(languages);
  
  // Only reinitialize if languages changed
  if (worker && currentLanguages === langCode) {
    return;
  }

  // Terminate existing worker if languages changed
  if (worker) {
    await worker.terminate();
    worker = null;
  }

  try {
    const createdWorker = await createWorker(langCode);
    worker = createdWorker;
    currentLanguages = langCode;
    await addLogEntry('info', 'OCR worker initialized', { languages: langCode });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await addLogEntry('error', 'Failed to initialize OCR worker', { error: errorMessage, languages: langCode });
    throw error;
  }
}

/**
 * Terminate OCR worker
 */
export async function terminateOCR(): Promise<void> {
  if (worker) {
    await worker.terminate();
    worker = null;
    currentLanguages = '';
    await addLogEntry('info', 'OCR worker terminated');
  }
}

/**
 * Detect language from text (simple heuristic)
 */
export function detectLanguage(text: string): string {
  // Simple language detection based on common words
  const patterns = {
    'deu': /\b(der|die|das|und|ist|für|mit|auf|ein|eine|Rechnung|Datum|Betrag)\b/gi,
    'eng': /\b(the|and|is|for|with|on|a|an|invoice|date|amount)\b/gi,
    'fra': /\b(le|la|les|et|est|pour|avec|sur|un|une|facture|date|montant)\b/gi,
    'spa': /\b(el|la|los|y|es|para|con|sobre|un|una|factura|fecha|importe)\b/gi,
    'ita': /\b(il|la|gli|e|è|per|con|su|un|una|fattura|data|importo)\b/gi,
    'nld': /\b(de|het|en|is|voor|met|op|een|factuur|datum|bedrag)\b/gi,
    'pol': /\b(i|w|na|z|do|faktura|data|kwota)\b/gi,
    'por': /\b(o|a|os|as|e|é|para|com|sobre|um|uma|fatura|data|valor)\b/gi,
    'rus': /\b(и|в|на|с|для|счет|дата|сумма)\b/gi,
  };

  let maxMatches = 0;
  let detectedLang = 'deu'; // Default

  for (const [lang, pattern] of Object.entries(patterns)) {
    const matches = (text.match(pattern) || []).length;
    if (matches > maxMatches) {
      maxMatches = matches;
      detectedLang = lang;
    }
  }

  return detectedLang;
}

/**
 * Extract text from PDF page using OCR
 */
export async function extractTextFromPDFPage(
  pdfPath: string,
  pageNumber: number = 1,
  mainWindow?: BrowserWindow | null
): Promise<string> {
  if (!worker) {
    await initializeOCR();
  }

  if (!worker) {
    throw new Error('OCR worker not initialized');
  }

  try {
    // Send progress update
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('processing:progress', {
        filePath: pdfPath,
        stage: 'ocr',
        progress: 0,
        message: `Starting OCR for page ${pageNumber}`,
      });
    }

    // Note: tesseract.js works with images, not PDFs directly
    // For PDF OCR, we would need to convert PDF pages to images first
    // This is a simplified version - in production, use pdf-poppler or pdf2pic
    
    await addLogEntry('warn', 'OCR for PDF pages requires PDF to image conversion', {
      pdfPath,
      pageNumber,
    });

    // Placeholder - would need pdf2pic or similar library
    // For now, return empty string
    return '';

    // Example implementation with pdf2pic (would need to install):
    // const pdf2pic = require('pdf2pic');
    // const options = {
    //   density: 300,
    //   saveFilename: 'page',
    //   savePath: './temp',
    //   format: 'png',
    //   width: 2000,
    //   height: 2000,
    // };
    // const converter = pdf2pic.fromPath(pdfPath, options);
    // const result = await converter(pageNumber);
    // const { data } = await worker.recognize(result.path);
    // return data.text;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await addLogEntry('error', 'OCR extraction failed', {
      pdfPath,
      pageNumber,
      error: errorMessage,
    });
    throw error;
  }
}

/**
 * Extract text from image file using OCR
 */
export async function extractTextFromImage(
  imagePath: string,
  languages: string[] = ['deu', 'eng'],
  mainWindow?: BrowserWindow | null
): Promise<string> {
  // Initialize with specified languages
  await initializeOCR(languages);

  if (!worker) {
    throw new Error('OCR worker not initialized');
  }

  try {
    // Send progress update
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('processing:progress', {
        filePath: imagePath,
        stage: 'ocr',
        progress: 0,
        message: `Starting OCR (${languages.join(', ')})`,
      });
    }

    const { data } = await worker.recognize(imagePath);

    // If auto-detection is enabled, try to detect language from result
    let detectedLang = '';
    if (languages.includes('auto') && data.text.length > 50) {
      detectedLang = detectLanguage(data.text);
      await addLogEntry('info', 'Language detected', { language: detectedLang });
    }

    // Send progress update
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('processing:progress', {
        filePath: imagePath,
        stage: 'ocr',
        progress: 100,
        message: detectedLang ? `OCR completed (detected: ${detectedLang})` : 'OCR completed',
      });
    }

    await addLogEntry('info', 'OCR extraction completed', {
      imagePath,
      textLength: data.text.length,
      languages: languages.join(','),
      detectedLanguage: detectedLang || undefined,
    });

    return data.text;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await addLogEntry('error', 'OCR extraction failed', {
      imagePath,
      error: errorMessage,
      languages: languages.join(','),
    });
    throw error;
  }
}
