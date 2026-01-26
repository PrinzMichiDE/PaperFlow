import { createWorker } from 'tesseract.js';
import { addLogEntry } from './ipc-handlers';
import type { BrowserWindow } from 'electron';

let worker: Awaited<ReturnType<typeof createWorker>> | null = null;

/**
 * Initialize OCR worker
 */
export async function initializeOCR(): Promise<void> {
  if (worker) {
    return;
  }

  try {
    const createdWorker = await createWorker('deu+eng'); // German + English
    worker = createdWorker;
    await addLogEntry('info', 'OCR worker initialized');
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await addLogEntry('error', 'Failed to initialize OCR worker', { error: errorMessage });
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
    await addLogEntry('info', 'OCR worker terminated');
  }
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
        filePath: imagePath,
        stage: 'ocr',
        progress: 0,
        message: 'Starting OCR',
      });
    }

    const { data } = await worker.recognize(imagePath);

    // Send progress update
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('processing:progress', {
        filePath: imagePath,
        stage: 'ocr',
        progress: 100,
        message: 'OCR completed',
      });
    }

    await addLogEntry('info', 'OCR extraction completed', {
      imagePath,
      textLength: data.text.length,
    });

    return data.text;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await addLogEntry('error', 'OCR extraction failed', {
      imagePath,
      error: errorMessage,
    });
    throw error;
  }
}
