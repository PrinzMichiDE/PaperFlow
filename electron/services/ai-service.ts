import axios from 'axios';
import { addLogEntry } from './ipc-handlers';
import type { ProfileConfig } from './types';

/**
 * Get available OpenAI models
 */
export async function getOpenAIModels(
  apiKey: string,
  baseUrl?: string
): Promise<string[]> {
  try {
    const url = baseUrl || 'https://api.openai.com';
    const apiUrl = url.endsWith('/') ? `${url}v1/models` : `${url}/v1/models`;
    
    const response = await axios.get(apiUrl, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      timeout: 10000,
    });

    if (response.status === 200 && response.data?.data) {
      // Filter and sort models
      const models = response.data.data
        .map((model: { id: string }) => model.id)
        .filter((id: string) => {
          // Filter for chat completion models (gpt-*)
          return id.startsWith('gpt-') || id.startsWith('o1-') || id.startsWith('o3-');
        })
        .sort((a: string, b: string) => {
          // Sort by model name (newer models first)
          return b.localeCompare(a);
        });
      
      return models;
    }
    
    return [];
  } catch (error) {
    console.error('Failed to fetch OpenAI models:', error);
    // Return default models as fallback
    return [
      'gpt-4o',
      'gpt-4o-mini',
      'gpt-4-turbo',
      'gpt-4',
      'gpt-3.5-turbo',
    ];
  }
}

/**
 * Test OpenAI API connection
 */
export async function testAIConnection(
  apiKey: string,
  provider: 'openai' | 'ollama' = 'openai',
  customUrl?: string
): Promise<boolean> {
  try {
    if (provider === 'openai') {
      const baseUrl = customUrl || 'https://api.openai.com';
      const testUrl = baseUrl.endsWith('/') ? `${baseUrl}v1/models` : `${baseUrl}/v1/models`;
      const response = await axios.get(testUrl, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        timeout: 5000,
      });
      return response.status === 200;
    } else {
      // Test Ollama connection
      const ollamaUrl = customUrl || process.env.OLLAMA_URL || 'http://localhost:11434';
      const response = await axios.get(`${ollamaUrl}/api/tags`, {
        timeout: 5000,
      });
      return response.status === 200;
    }
  } catch (error) {
    console.error('AI connection test failed:', error);
    return false;
  }
}

/**
 * Generate filename using AI
 */
export async function generateFilename(
  text: string,
  config: ProfileConfig,
  mainWindow?: Electron.BrowserWindow | null,
  extractedData?: ExtractedPDFData
): Promise<string> {
  // If AI is disabled, use rule-based naming
  if (config.aiProvider === 'none' || !config.aiProvider) {
    return generateRuleBasedFilename(text, config.namingPattern, extractedData);
  }

  try {
    if (config.aiProvider === 'openai') {
      return await generateFilenameOpenAI(text, config, mainWindow);
    } else if (config.aiProvider === 'ollama') {
      return await generateFilenameOllama(text, config, mainWindow);
    } else {
      // Fallback to rule-based naming
      return generateRuleBasedFilename(text, config.namingPattern, extractedData);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await addLogEntry('error', 'AI filename generation failed', { error: errorMessage });
    
    // Fallback to rule-based naming
    return generateRuleBasedFilename(text, config.namingPattern, extractedData);
  }
}

/**
 * Generate filename using OpenAI
 */
async function generateFilenameOpenAI(
  text: string,
  config: ProfileConfig,
  mainWindow?: Electron.BrowserWindow | null
): Promise<string> {
  if (!config.aiApiKey) {
    throw new Error('OpenAI API key not configured');
  }

  const prompt = buildPrompt(text, config.namingPattern);
  const baseUrl = config.openaiUrl || 'https://api.openai.com';
  const apiUrl = baseUrl.endsWith('/') ? `${baseUrl}v1/chat/completions` : `${baseUrl}/v1/chat/completions`;
  const model = config.aiModel || 'gpt-3.5-turbo';

  // Send progress update
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('processing:progress', {
      filePath: '',
      stage: 'ai',
      progress: 50,
      message: `Generating filename with OpenAI (${model})...`,
    });
  }

  try {
    const response = await axios.post(
      apiUrl,
      {
        model,
        messages: [
          {
            role: 'system',
            content: 'You are a helpful assistant that generates clean, descriptive filenames for documents based on their content. Return only the filename without any explanation or additional text.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        max_tokens: 100,
        temperature: 0.3,
      },
      {
        headers: {
          Authorization: `Bearer ${config.aiApiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 30000,
      }
    );

    const filename = response.data.choices[0]?.message?.content?.trim() || '';
    
    if (!filename) {
      throw new Error('Empty response from OpenAI');
    }

    // Sanitize filename
    const sanitized = sanitizeFilename(filename);

    await addLogEntry('info', 'Filename generated with OpenAI', { 
      filename: sanitized,
      model,
      url: baseUrl,
    });

    return sanitized;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await addLogEntry('error', 'OpenAI API call failed', { 
      error: errorMessage,
      model,
      url: baseUrl,
    });
    throw error;
  }
}

/**
 * Generate filename using Ollama
 */
async function generateFilenameOllama(
  text: string,
  config: ProfileConfig,
  mainWindow?: Electron.BrowserWindow | null
): Promise<string> {
  const ollamaUrl = config.ollamaUrl || 'http://localhost:11434';
  const model = config.aiModel || 'llama2';

  const prompt = buildPrompt(text, config.namingPattern);

  // Send progress update
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('processing:progress', {
      filePath: '',
      stage: 'ai',
      progress: 50,
      message: 'Generating filename with Ollama...',
    });
  }

  try {
    const response = await axios.post(
      `${ollamaUrl}/api/generate`,
      {
        model,
        prompt,
        stream: false,
      },
      {
        timeout: 60000, // Ollama can be slower
      }
    );

    const filename = response.data.response?.trim() || '';
    
    if (!filename) {
      throw new Error('Empty response from Ollama');
    }

    // Sanitize filename
    const sanitized = sanitizeFilename(filename);

    await addLogEntry('info', 'Filename generated with Ollama', { filename: sanitized });

    return sanitized;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await addLogEntry('error', 'Ollama API call failed', { error: errorMessage });
    throw error;
  }
}

/**
 * Build prompt for AI
 */
function buildPrompt(text: string, namingPattern: string): string {
  const textPreview = text.substring(0, 2000); // Limit text length

  return `Based on the following document content, generate a descriptive filename following this pattern: ${namingPattern}

Document content:
${textPreview}

Generate only the filename without extension, following the pattern exactly.`;
}

/**
 * Interface for extracted PDF data used in rule-based naming
 */
export interface ExtractedPDFData {
  text: string;
  invoiceNumber?: string;
  date?: string;
  amount?: string;
}

/**
 * Generate filename using rule-based approach (fallback or when AI is disabled)
 */
export function generateRuleBasedFilename(
  text: string, 
  namingPattern?: string,
  extractedData?: ExtractedPDFData
): string {
  // Extract date with multiple patterns
  let date = extractedData?.date;
  if (!date) {
    const datePatterns = [
      /(?:Datum|Date|Rechnungsdatum|Invoice\s*Date)[\s:]*(\d{1,2}[.\-/]\d{1,2}[.\-/]\d{2,4})/i,
      /(\d{1,2}[.\-/]\d{1,2}[.\-/]\d{2,4})/,
      /(\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2})/,
    ];
    
    for (const pattern of datePatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        date = match[1].trim();
        break;
      }
    }
  }
  
  // Normalize date format
  const normalizedDate = date ? normalizeDate(date) : new Date().toISOString().split('T')[0];
  const dateParts = parseDate(normalizedDate);

  // Extract invoice number
  let invoiceNumber = extractedData?.invoiceNumber;
  if (!invoiceNumber) {
    const invoicePatterns = [
      /(?:Rechnung|Invoice|Bill)[\s:]*#?\s*([A-Z0-9\-]+)/i,
      /(?:Rechnungsnummer|Invoice\s*Number|Bill\s*Number)[\s:]*([A-Z0-9\-]+)/i,
      /(?:Nr\.|No\.|#)[\s:]*([A-Z0-9\-]+)/i,
      /(?:RE|INV|BILL)[\s:]*([A-Z0-9\-]+)/i,
    ];
    
    for (const pattern of invoicePatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        invoiceNumber = match[1].trim();
        break;
      }
    }
  }
  const identifier = invoiceNumber || 'document';

  // Extract vendor/supplier name
  const vendorPatterns = [
    /(?:Von|From|Lieferant|Supplier|Verkäufer|Seller)[\s:]*([A-Za-z0-9\s\-&.]+)/i,
    /(?:Firma|Company|Firmenname)[\s:]*([A-Za-z0-9\s\-&.]+)/i,
    /^([A-Z][A-Za-z0-9\s\-&.]+?)(?:\s|$)/m, // First capitalized word/line
  ];
  
  let vendor: string | undefined;
  for (const pattern of vendorPatterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      const candidate = match[1].trim();
      // Filter out common non-vendor words
      if (candidate.length > 2 && !/^(Rechnung|Invoice|Datum|Date|Betrag|Amount)$/i.test(candidate)) {
        vendor = candidate;
        break;
      }
    }
  }
  
  const vendorName = vendor ? sanitizeVendorName(vendor) : 'unknown';
  const vendorShort = vendor ? getVendorShort(vendor) : 'unk';

  // Extract amount
  let amount = extractedData?.amount;
  if (!amount) {
    const amountPatterns = [
      /(?:Betrag|Amount|Total|Summe|Gesamtbetrag)[\s:]*([\d.,]+\s*€|EUR[\s:]*[\d.,]+|[\d.,]+\s*EUR)/i,
      /([\d.,]+\s*€|EUR[\s:]*[\d.,]+)/i,
      /(?:Gesamt|Total)[\s:]*([\d.,]+)/i,
    ];
    
    for (const pattern of amountPatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        amount = match[1].trim().replace(/[€\s]/g, '').replace(',', '.');
        break;
      }
    }
  }
  const amountValue = amount || '0';

  // Generate timestamp
  const now = new Date();
  const timestamp = now.toISOString().replace(/[:.]/g, '-').substring(0, 19);

  // Use naming pattern if provided, otherwise use default
  if (namingPattern) {
    let filename = namingPattern
      // Date placeholders
      .replace(/{date}/g, normalizedDate)
      .replace(/{year}/g, dateParts.year)
      .replace(/{month}/g, dateParts.month)
      .replace(/{day}/g, dateParts.day)
      .replace(/{yearMonth}/g, `${dateParts.year}-${dateParts.month}`)
      // Invoice placeholders
      .replace(/{invoice}/g, identifier)
      // Vendor placeholders
      .replace(/{vendor}/g, vendorName)
      .replace(/{vendorShort}/g, vendorShort)
      // Amount placeholder
      .replace(/{amount}/g, amountValue)
      // Timestamp placeholder
      .replace(/{timestamp}/g, timestamp);
    
    // Remove any remaining placeholders that weren't replaced
    filename = filename.replace(/{[^}]+}/g, '');
    
    return sanitizeFilename(filename);
  }

  return `${normalizedDate}_${identifier}`;
}

/**
 * Normalize date format to YYYY-MM-DD
 */
function normalizeDate(dateStr: string): string {
  // Try to parse different date formats
  const formats = [
    /(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/, // YYYY-MM-DD
    /(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})/, // DD-MM-YYYY
    /(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{2})/,  // DD-MM-YY
  ];

  for (const format of formats) {
    const match = dateStr.match(format);
    if (match) {
      let year = match[1];
      let month = match[2];
      let day = match[3];

      // Handle YY format (assume 20YY if < 50, else 19YY)
      if (year.length === 2) {
        const yearNum = parseInt(year);
        year = yearNum < 50 ? `20${year}` : `19${year}`;
      }

      // Handle DD-MM-YYYY format
      if (day.length === 4) {
        [year, month, day] = [day, month, year];
      }

      // Pad with zeros
      month = month.padStart(2, '0');
      day = day.padStart(2, '0');

      return `${year}-${month}-${day}`;
    }
  }

  // If parsing fails, try Date constructor
  const parsed = new Date(dateStr.replace(/[.\-]/g, '/'));
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }

  return new Date().toISOString().split('T')[0];
}

/**
 * Parse date string into components
 */
function parseDate(dateStr: string): { year: string; month: string; day: string } {
  const parts = dateStr.split('-');
  return {
    year: parts[0] || new Date().getFullYear().toString(),
    month: parts[1] || (new Date().getMonth() + 1).toString().padStart(2, '0'),
    day: parts[2] || new Date().getDate().toString().padStart(2, '0'),
  };
}

/**
 * Sanitize vendor name for filename
 */
function sanitizeVendorName(vendor: string): string {
  return vendor
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[<>:"/\\|?*]/g, '')
    .substring(0, 50);
}

/**
 * Get short version of vendor name (first 3-5 characters)
 */
function getVendorShort(vendor: string): string {
  // Remove common prefixes and get first meaningful word
  const cleaned = vendor
    .replace(/^(GmbH|AG|Ltd|Inc|Corp|Co\.|Company)\s*/i, '')
    .trim();
  
  // Get first word or first 5 characters
  const firstWord = cleaned.split(/\s+/)[0];
  return firstWord.substring(0, 5).toUpperCase();
}

/**
 * Sanitize filename to remove invalid characters
 */
function sanitizeFilename(filename: string): string {
  // Remove invalid characters for Windows/macOS/Linux
  return filename
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_{2,}/g, '_')
    .trim()
    .substring(0, 255); // Max filename length
}
