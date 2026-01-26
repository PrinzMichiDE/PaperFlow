import chokidar, { FSWatcher } from 'chokidar';
import path from 'path';
import { BrowserWindow } from 'electron';
import { addLogEntry } from './ipc-handlers';
import { waitForFileReady, calculateFileHash, isDuplicate, markAsProcessed } from './duplicate-detector';
import { extractPDFData, isScannedPDF } from './pdf-processor';
import { extractTextFromPDFPage } from './ocr-service';
import { generateFilename } from './ai-service';
import { parseZUGFeRD, hasZUGFeRDData, generateFilenameFromZUGFeRD } from './zugferd-parser';
import { promises as fs } from 'fs';
import type { ProfileConfig } from './types';

let watcher: FSWatcher | null = null;
let currentProfileId: string | null = null;
let currentProfile: ProfileConfig | null = null;
let mainWindowRef: BrowserWindow | null = null;

/**
 * Start watching folder for new PDF files
 */
export async function startFileWatching(
  profileId: string,
  profile: ProfileConfig,
  mainWindow: BrowserWindow | null
): Promise<void> {
  if (watcher) {
    await stopFileWatching();
  }

  mainWindowRef = mainWindow;
  currentProfileId = profileId;
  currentProfile = profile;

  const watchPath = profile.inputFolder;

  if (!watchPath) {
    throw new Error('Input folder not configured');
  }

  // Check if folder exists
  try {
    await fs.access(watchPath);
  } catch {
    throw new Error(`Input folder does not exist: ${watchPath}`);
  }

  watcher = chokidar.watch(watchPath, {
    ignored: /(^|[\/\\])\../, // Ignore dotfiles
    persistent: true,
    ignoreInitial: true,
    awaitWriteFinish: {
      stabilityThreshold: 1000,
      pollInterval: 500,
    },
  });

  watcher.on('add', async (filePath: string) => {
    if (path.extname(filePath).toLowerCase() === '.pdf') {
      await processNewFile(filePath);
    }
  });

  watcher.on('error', (error: unknown) => {
    const errorMessage = error instanceof Error ? error.message : String(error);
    addLogEntry('error', 'File watcher error', {
      error: errorMessage,
    });
  });

  await addLogEntry('info', 'File watching started', {
    profileId,
    watchPath,
  });

  // Send event to renderer
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('file:monitoring-started', { profileId });
  }
}

/**
 * Stop watching folder
 */
export async function stopFileWatching(): Promise<void> {
  if (watcher) {
    await watcher.close();
    watcher = null;
    currentProfileId = null;
    currentProfile = null;

    await addLogEntry('info', 'File watching stopped');

    // Send event to renderer
    if (mainWindowRef && !mainWindowRef.isDestroyed()) {
      mainWindowRef.webContents.send('file:monitoring-stopped');
    }
  }
}

/**
 * Process a newly detected PDF file
 */
async function processNewFile(filePath: string): Promise<void> {
  if (!currentProfile) {
    await addLogEntry('error', 'No profile configured for file processing', { filePath });
    return;
  }

  try {
    // Send progress update
    if (mainWindowRef && !mainWindowRef.isDestroyed()) {
      mainWindowRef.webContents.send('processing:progress', {
        filePath,
        stage: 'detected',
        progress: 0,
        message: 'File detected, waiting for completion...',
      });
    }

    // Wait for file to be fully written
    const isReady = await waitForFileReady(filePath);
    if (!isReady) {
      await addLogEntry('warn', 'File not ready after timeout', { filePath });
      return;
    }

    // Calculate hash and check for duplicates
    const fileHash = await calculateFileHash(filePath);
    if (await isDuplicate(fileHash)) {
      await addLogEntry('info', 'File already processed (duplicate)', { filePath, fileHash });
      return;
    }

    // Send progress update
    if (mainWindowRef && !mainWindowRef.isDestroyed()) {
      mainWindowRef.webContents.send('processing:progress', {
        filePath,
        stage: 'processing',
        progress: 10,
        message: 'Extracting PDF data...',
      });
    }

    // Extract PDF data
    const pdfData = await extractPDFData(filePath);
    let extractedText = pdfData.text;

    // Check if PDF is scanned (needs OCR)
    if (isScannedPDF(extractedText) && currentProfile.ocrEnabled) {
      if (mainWindowRef && !mainWindowRef.isDestroyed()) {
        mainWindowRef.webContents.send('processing:progress', {
          filePath,
          stage: 'ocr',
          progress: 30,
          message: 'Running OCR...',
        });
      }

      // Extract text using OCR (first page only for now)
      // Note: extractTextFromPDFPage would need to be updated to support languages
      // For now, we'll use extractTextFromImage if we convert PDF to image
      // OCR languages are configured in the profile and will be used when PDF-to-image conversion is implemented
      const ocrText = await extractTextFromPDFPage(filePath, 1, mainWindowRef);
      if (ocrText) {
        extractedText = ocrText;
      }
    }

    // Check for ZUGFeRD/XRechnung data
    let zugferdData = null;
    let hasStructuredData = false;
    if (currentProfile.zugferdEnabled || currentProfile.xrechnungEnabled) {
      const { hasZUGFeRD, hasXRechnung } = await hasZUGFeRDData(filePath);
      if ((currentProfile.zugferdEnabled && hasZUGFeRD) || (currentProfile.xrechnungEnabled && hasXRechnung)) {
        zugferdData = await parseZUGFeRD(filePath);
        if (zugferdData) {
          hasStructuredData = true;
          await addLogEntry('info', 'Structured invoice data found', {
            filePath,
            type: zugferdData.type || 'ZUGFeRD',
          });
        }
      }
    }

    // Generate filename
    let newFilename: string;

    if (zugferdData) {
      // Use ZUGFeRD/XRechnung data for filename with naming pattern
      newFilename = generateFilenameFromZUGFeRD(zugferdData, currentProfile.namingPattern);
    } else if (currentProfile.aiProvider && currentProfile.aiApiKey) {
      // Use AI to generate filename
      if (mainWindowRef && !mainWindowRef.isDestroyed()) {
        mainWindowRef.webContents.send('processing:progress', {
          filePath,
          stage: 'ai',
          progress: 60,
          message: 'Generating filename with AI...',
        });
      }

      newFilename = await generateFilename(extractedText, currentProfile, mainWindowRef);
    } else {
      // Fallback to rule-based naming
      const date = pdfData.date || new Date().toISOString().split('T')[0];
      const invoiceNumber = pdfData.invoiceNumber || 'document';
      newFilename = `${date}_${invoiceNumber}`;
    }

    // Ensure filename has .pdf extension
    if (!newFilename.endsWith('.pdf')) {
      newFilename += '.pdf';
    }

    // Copy or move file to output folder
    const outputPath = path.join(currentProfile.outputFolder, newFilename);
    
    // Ensure output folder exists
    await fs.mkdir(currentProfile.outputFolder, { recursive: true });

    // Handle file name conflicts
    let finalOutputPath = outputPath;
    let counter = 1;
    while (await fileExists(finalOutputPath)) {
      const ext = path.extname(newFilename);
      const nameWithoutExt = path.basename(newFilename, ext);
      finalOutputPath = path.join(
        currentProfile.outputFolder,
        `${nameWithoutExt}_${counter}${ext}`
      );
      counter++;
    }

    // Send progress update
    if (mainWindowRef && !mainWindowRef.isDestroyed()) {
      mainWindowRef.webContents.send('processing:progress', {
        filePath,
        stage: 'renaming',
        progress: 90,
        message: hasStructuredData ? 'Copying file (ZUGFeRD/XRechnung preserved)...' : 'Moving file...',
      });
    }

    // If file contains ZUGFeRD/XRechnung data, copy instead of move to preserve original
    if (hasStructuredData) {
      await fs.copyFile(filePath, finalOutputPath);
      await addLogEntry('info', 'File copied (ZUGFeRD/XRechnung preserved)', {
        originalPath: filePath,
        copiedPath: finalOutputPath,
      });
    } else {
      // Move file (normal processing)
      await fs.rename(filePath, finalOutputPath);
    }

    // Mark as processed
    await markAsProcessed(fileHash, filePath, finalOutputPath, currentProfileId || undefined);

    // Send completion update
    if (mainWindowRef && !mainWindowRef.isDestroyed()) {
      mainWindowRef.webContents.send('processing:progress', {
        filePath,
        stage: 'complete',
        progress: 100,
        message: 'File processed successfully',
      });

      mainWindowRef.webContents.send('file:new-file-detected', {
        originalPath: filePath,
        newPath: finalOutputPath,
      });
    }

    await addLogEntry('info', 'File processed successfully', {
      originalPath: filePath,
      newPath: finalOutputPath,
      filename: newFilename,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    await addLogEntry('error', 'File processing failed', {
      filePath,
      error: errorMessage,
    });

    // Send error update
    if (mainWindowRef && !mainWindowRef.isDestroyed()) {
      mainWindowRef.webContents.send('processing:progress', {
        filePath,
        stage: 'error',
        progress: 0,
        message: `Error: ${errorMessage}`,
      });
    }
  }
}

/**
 * Check if file exists
 */
async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}
