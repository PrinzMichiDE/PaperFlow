import path from 'path';
import { BrowserWindow } from 'electron';
import { promises as fs } from 'fs';
import { addLogEntry } from './ipc-handlers';
import { waitForFileReady, calculateFileHash, isDuplicate, markAsProcessed } from './duplicate-detector';
import { extractPDFData, isScannedPDF } from './pdf-processor';
import { extractTextFromPDFPage } from './ocr-service';
import { generateFilename } from './ai-service';
import { parseZUGFeRD, hasZUGFeRDData, generateFilenameFromZUGFeRD } from './zugferd-parser';
import type { ProfileConfig, ProcessResult, OutputFolderRule } from './types';

/**
 * Extracted data used for dynamic output path resolution and rule evaluation
 */
export interface ProcessingContext {
  text: string;
  invoiceNumber?: string;
  date?: string;
  amount?: string;
  vendor?: string;
  year?: string;
  month?: string;
  day?: string;
  hasStructuredData: boolean;
  zugferdType?: 'ZUGFeRD' | 'XRechnung';
}

/**
 * Process a PDF file through the complete pipeline
 * This is the shared processing logic used by both file watcher and email service
 */
export async function processFile(
  filePath: string,
  profileId: string,
  profile: ProfileConfig,
  mainWindow: BrowserWindow | null,
  options: {
    source?: 'file-watcher' | 'email' | 'manual';
    skipDuplicateCheck?: boolean;
  } = {}
): Promise<ProcessResult> {
  const source = options.source || 'manual';

  try {
    // Send progress update
    sendProgress(mainWindow, filePath, 'detected', 0, 'File detected, waiting for completion...');

    // Wait for file to be fully written
    const isReady = await waitForFileReady(filePath);
    if (!isReady) {
      await addLogEntry('warn', 'File not ready after timeout', { filePath });
      return {
        success: false,
        originalPath: filePath,
        error: 'File not ready after timeout',
      };
    }

    // Calculate hash and check for duplicates
    const fileHash = await calculateFileHash(filePath);
    if (!options.skipDuplicateCheck && await isDuplicate(fileHash)) {
      await addLogEntry('info', 'File already processed (duplicate)', { filePath, fileHash });
      return {
        success: false,
        originalPath: filePath,
        error: 'File already processed (duplicate)',
      };
    }

    // Send progress update
    sendProgress(mainWindow, filePath, 'processing', 10, 'Extracting PDF data...');

    // Extract PDF data
    const pdfData = await extractPDFData(filePath);
    let extractedText = pdfData.text;

    // Check if PDF is scanned (needs OCR)
    if (isScannedPDF(extractedText) && profile.ocrEnabled) {
      sendProgress(mainWindow, filePath, 'ocr', 30, 'Running OCR...');

      const ocrText = await extractTextFromPDFPage(filePath, 1, mainWindow);
      if (ocrText) {
        extractedText = ocrText;
      }
    }

    // Check for ZUGFeRD/XRechnung data
    let zugferdData = null;
    let hasStructuredData = false;
    if (profile.zugferdEnabled || profile.xrechnungEnabled) {
      const { hasZUGFeRD, hasXRechnung } = await hasZUGFeRDData(filePath);
      if ((profile.zugferdEnabled && hasZUGFeRD) || (profile.xrechnungEnabled && hasXRechnung)) {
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

    // Build processing context for dynamic output path resolution
    const context = buildProcessingContext(pdfData, zugferdData, extractedText);

    // Generate filename
    let newFilename: string;

    if (zugferdData) {
      newFilename = generateFilenameFromZUGFeRD(zugferdData, profile.namingPattern);
    } else if (profile.aiProvider && profile.aiProvider !== 'none' && profile.aiApiKey) {
      sendProgress(mainWindow, filePath, 'ai', 60, 'Generating filename with AI...');
      newFilename = await generateFilename(extractedText, profile, mainWindow);
    } else {
      const date = pdfData.date || new Date().toISOString().split('T')[0];
      const invoiceNumber = pdfData.invoiceNumber || 'document';
      newFilename = `${date}_${invoiceNumber}`;
    }

    // Ensure filename has .pdf extension
    if (!newFilename.endsWith('.pdf')) {
      newFilename += '.pdf';
    }

    // Resolve dynamic output path
    const resolvedOutputFolder = resolveOutputPath(profile, context);
    
    // Ensure output folder exists
    await fs.mkdir(resolvedOutputFolder, { recursive: true });

    // Build full output path
    const outputPath = path.join(resolvedOutputFolder, newFilename);

    // Handle file name conflicts
    let finalOutputPath = outputPath;
    let counter = 1;
    while (await fileExists(finalOutputPath)) {
      const ext = path.extname(newFilename);
      const nameWithoutExt = path.basename(newFilename, ext);
      finalOutputPath = path.join(resolvedOutputFolder, `${nameWithoutExt}_${counter}${ext}`);
      counter++;
    }

    // Send progress update
    sendProgress(
      mainWindow,
      filePath,
      'renaming',
      90,
      hasStructuredData ? 'Copying file (ZUGFeRD/XRechnung preserved)...' : 'Moving file...'
    );

    // If file contains ZUGFeRD/XRechnung data, copy instead of move to preserve original
    if (hasStructuredData) {
      await fs.copyFile(filePath, finalOutputPath);
      await addLogEntry('info', 'File copied (ZUGFeRD/XRechnung preserved)', {
        originalPath: filePath,
        copiedPath: finalOutputPath,
      });
    } else {
      await fs.rename(filePath, finalOutputPath);
    }

    // Mark as processed
    await markAsProcessed(fileHash, filePath, finalOutputPath, profileId);

    // Send completion update
    sendProgress(mainWindow, filePath, 'complete', 100, 'File processed successfully');

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('file:new-file-detected', {
        originalPath: filePath,
        newPath: finalOutputPath,
        source,
      });
    }

    await addLogEntry('info', 'File processed successfully', {
      originalPath: filePath,
      newPath: finalOutputPath,
      filename: newFilename,
      source,
    });

    return {
      success: true,
      originalPath: filePath,
      newPath: finalOutputPath,
      metadata: {
        invoiceNumber: pdfData.invoiceNumber,
        date: pdfData.date,
        amount: pdfData.amount,
      },
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    await addLogEntry('error', 'File processing failed', {
      filePath,
      error: errorMessage,
      source,
    });

    sendProgress(mainWindow, filePath, 'error', 0, `Error: ${errorMessage}`);

    return {
      success: false,
      originalPath: filePath,
      error: errorMessage,
    };
  }
}

/**
 * Build processing context from extracted data
 */
function buildProcessingContext(
  pdfData: { text: string; invoiceNumber?: string; date?: string; amount?: string },
  zugferdData: {
    invoiceNumber?: string;
    invoiceDate?: string;
    amount?: string;
    supplier?: { name?: string };
    type?: 'ZUGFeRD' | 'XRechnung';
  } | null,
  extractedText: string
): ProcessingContext {
  // Parse date to extract year, month, day
  const dateStr = zugferdData?.invoiceDate || pdfData.date || new Date().toISOString().split('T')[0];
  const dateParts = parseDateParts(dateStr);

  // Get vendor from ZUGFeRD or try to extract from text
  const vendor = zugferdData?.supplier?.name || extractVendorFromText(extractedText);

  return {
    text: extractedText,
    invoiceNumber: zugferdData?.invoiceNumber || pdfData.invoiceNumber,
    date: dateParts.formatted,
    amount: zugferdData?.amount || pdfData.amount,
    vendor,
    year: dateParts.year,
    month: dateParts.month,
    day: dateParts.day,
    hasStructuredData: zugferdData !== null,
    zugferdType: zugferdData?.type,
  };
}

/**
 * Parse date string to extract year, month, day
 */
function parseDateParts(dateStr: string): { year: string; month: string; day: string; formatted: string } {
  try {
    // Try to parse various date formats
    let date: Date | null = null;

    // Try ISO format first (YYYY-MM-DD)
    if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
      date = new Date(dateStr);
    }
    // Try German format (DD.MM.YYYY)
    else if (/^\d{1,2}\.\d{1,2}\.\d{4}$/.test(dateStr)) {
      const parts = dateStr.split('.');
      date = new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
    }
    // Try US format (MM/DD/YYYY)
    else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dateStr)) {
      const parts = dateStr.split('/');
      date = new Date(parseInt(parts[2]), parseInt(parts[0]) - 1, parseInt(parts[1]));
    }
    // Try to parse as generic date
    else {
      date = new Date(dateStr);
    }

    if (date && !isNaN(date.getTime())) {
      return {
        year: date.getFullYear().toString(),
        month: (date.getMonth() + 1).toString().padStart(2, '0'),
        day: date.getDate().toString().padStart(2, '0'),
        formatted: date.toISOString().split('T')[0],
      };
    }
  } catch {
    // Fall through to default
  }

  // Default to current date
  const now = new Date();
  return {
    year: now.getFullYear().toString(),
    month: (now.getMonth() + 1).toString().padStart(2, '0'),
    day: now.getDate().toString().padStart(2, '0'),
    formatted: now.toISOString().split('T')[0],
  };
}

/**
 * Try to extract vendor name from text using common patterns
 */
function extractVendorFromText(text: string): string | undefined {
  const patterns = [
    /(?:Von|From|Absender|Sender)[\s:]*([A-Za-zÄÖÜäöüß\s]+(?:GmbH|AG|Ltd|Inc|Corp)?)/i,
    /(?:Lieferant|Vendor|Supplier)[\s:]*([A-Za-zÄÖÜäöüß\s]+)/i,
    /^([A-Za-zÄÖÜäöüß]+(?:\s+[A-Za-zÄÖÜäöüß]+)*\s+(?:GmbH|AG|Ltd|Inc|Corp))/m,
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
 * Resolve the output path based on profile configuration, patterns, and rules
 */
export function resolveOutputPath(profile: ProfileConfig, context: ProcessingContext): string {
  const baseOutputFolder = profile.outputFolder;

  // First, try to evaluate rules if they exist
  if (profile.outputFolderRules && profile.outputFolderRules.length > 0) {
    const rulePattern = evaluateOutputFolderRules(profile.outputFolderRules, context);
    if (rulePattern) {
      const resolvedPattern = resolvePattern(rulePattern, context);
      return path.join(baseOutputFolder, resolvedPattern);
    }
  }

  // If no rules match, try the default pattern
  if (profile.outputFolderPattern) {
    const resolvedPattern = resolvePattern(profile.outputFolderPattern, context);
    return path.join(baseOutputFolder, resolvedPattern);
  }

  // Fall back to base output folder
  return baseOutputFolder;
}

/**
 * Evaluate output folder rules and return the first matching pattern
 */
export function evaluateOutputFolderRules(
  rules: OutputFolderRule[],
  context: ProcessingContext
): string | null {
  // Sort rules by priority (lower = higher priority)
  const sortedRules = [...rules].sort((a, b) => (a.priority ?? 999) - (b.priority ?? 999));

  for (const rule of sortedRules) {
    // If no condition, the rule always matches
    if (!rule.condition) {
      return rule.pattern;
    }

    // Evaluate the condition
    if (evaluateCondition(rule.condition, context)) {
      return rule.pattern;
    }
  }

  return null;
}

/**
 * Evaluate a single condition against the processing context
 */
function evaluateCondition(
  condition: NonNullable<OutputFolderRule['condition']>,
  context: ProcessingContext
): boolean {
  const { field, operator, value } = condition;

  // Get the field value from context
  const fieldValue = getFieldValue(field, context);

  // If field value is undefined or null, condition doesn't match
  if (fieldValue === undefined || fieldValue === null) {
    return false;
  }

  // Convert to string for comparison (except for numeric operators)
  const strFieldValue = String(fieldValue).toLowerCase();
  const strValue = String(value).toLowerCase();

  switch (operator) {
    case 'equals':
      return strFieldValue === strValue;

    case 'contains':
      return strFieldValue.includes(strValue);

    case 'startsWith':
      return strFieldValue.startsWith(strValue);

    case 'endsWith':
      return strFieldValue.endsWith(strValue);

    case 'greaterThan': {
      const numFieldValue = parseFloat(strFieldValue.replace(/[^\d.,]/g, '').replace(',', '.'));
      const numValue = typeof value === 'number' ? value : parseFloat(String(value));
      return !isNaN(numFieldValue) && !isNaN(numValue) && numFieldValue > numValue;
    }

    case 'lessThan': {
      const numFieldValue = parseFloat(strFieldValue.replace(/[^\d.,]/g, '').replace(',', '.'));
      const numValue = typeof value === 'number' ? value : parseFloat(String(value));
      return !isNaN(numFieldValue) && !isNaN(numValue) && numFieldValue < numValue;
    }

    case 'matches':
      try {
        const regex = new RegExp(String(value), 'i');
        return regex.test(String(fieldValue));
      } catch {
        return false;
      }

    default:
      return false;
  }
}

/**
 * Get field value from processing context
 */
function getFieldValue(field: string, context: ProcessingContext): string | number | undefined {
  const fieldMap: Record<string, string | number | undefined> = {
    vendor: context.vendor,
    supplier: context.vendor,
    amount: context.amount,
    invoiceNumber: context.invoiceNumber,
    invoice: context.invoiceNumber,
    date: context.date,
    year: context.year,
    month: context.month,
    day: context.day,
    text: context.text,
    type: context.zugferdType,
  };

  return fieldMap[field.toLowerCase()] ?? context[field as keyof ProcessingContext] as string | number | undefined;
}

/**
 * Resolve pattern placeholders with actual values
 */
export function resolvePattern(pattern: string, context: ProcessingContext): string {
  let resolved = pattern
    // Date placeholders
    .replace(/{date}/gi, context.date || '')
    .replace(/{year}/gi, context.year || '')
    .replace(/{month}/gi, context.month || '')
    .replace(/{day}/gi, context.day || '')
    .replace(/{yearMonth}/gi, context.year && context.month ? `${context.year}-${context.month}` : '')
    // Invoice placeholders
    .replace(/{invoice}/gi, context.invoiceNumber || '')
    .replace(/{invoiceNumber}/gi, context.invoiceNumber || '')
    // Vendor placeholders
    .replace(/{vendor}/gi, sanitizePathComponent(context.vendor || 'unknown'))
    .replace(/{supplier}/gi, sanitizePathComponent(context.vendor || 'unknown'))
    .replace(/{vendorShort}/gi, sanitizePathComponent(context.vendor?.substring(0, 10) || 'unknown'))
    // Amount placeholders
    .replace(/{amount}/gi, context.amount?.replace(/[^\d.,]/g, '') || '')
    // Type placeholder
    .replace(/{type}/gi, context.zugferdType || '');

  // Remove any remaining unresolved placeholders
  resolved = resolved.replace(/{[^}]+}/g, '');

  // Clean up path separators and empty segments
  resolved = resolved
    .split(/[/\\]/)
    .filter((segment) => segment.trim().length > 0)
    .join(path.sep);

  return resolved;
}

/**
 * Sanitize a path component (folder name) to be safe for the filesystem
 */
function sanitizePathComponent(value: string): string {
  return value
    .trim()
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_{2,}/g, '_')
    .substring(0, 50);
}

/**
 * Send progress update to renderer
 */
function sendProgress(
  mainWindow: BrowserWindow | null,
  filePath: string,
  stage: 'detected' | 'processing' | 'ocr' | 'ai' | 'renaming' | 'complete' | 'error',
  progress: number,
  message: string
): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('processing:progress', {
      filePath,
      stage,
      progress,
      message,
    });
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

