import axios from 'axios';
import { addLogEntry } from './ipc-handlers';
import type { ProfileConfig } from './types';

/**
 * Test OpenAI API connection
 */
export async function testAIConnection(
  apiKey: string,
  provider: 'openai' | 'ollama' = 'openai'
): Promise<boolean> {
  try {
    if (provider === 'openai') {
      const response = await axios.get('https://api.openai.com/v1/models', {
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        timeout: 5000,
      });
      return response.status === 200;
    } else {
      // Test Ollama connection
      const ollamaUrl = process.env.OLLAMA_URL || 'http://localhost:11434';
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
  mainWindow?: Electron.BrowserWindow | null
): Promise<string> {
  try {
    if (config.aiProvider === 'openai') {
      return await generateFilenameOpenAI(text, config, mainWindow);
    } else {
      return await generateFilenameOllama(text, config, mainWindow);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await addLogEntry('error', 'AI filename generation failed', { error: errorMessage });
    
    // Fallback to rule-based naming
    return generateRuleBasedFilename(text);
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

  // Send progress update
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('processing:progress', {
      filePath: '',
      stage: 'ai',
      progress: 50,
      message: 'Generating filename with OpenAI...',
    });
  }

  try {
    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: config.aiModel || 'gpt-3.5-turbo',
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

    await addLogEntry('info', 'Filename generated with OpenAI', { filename: sanitized });

    return sanitized;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await addLogEntry('error', 'OpenAI API call failed', { error: errorMessage });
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
 * Generate filename using rule-based approach (fallback)
 */
function generateRuleBasedFilename(text: string): string {
  // Extract date
  const dateMatch = text.match(/(\d{1,2}[.\-/]\d{1,2}[.\-/]\d{2,4})/);
  const date = dateMatch ? dateMatch[1].replace(/[.\-]/g, '-') : new Date().toISOString().split('T')[0];

  // Extract invoice number or identifier
  const invoiceMatch = text.match(/(?:Rechnung|Invoice|Nr\.|No\.|#)[\s:]*([A-Z0-9\-]+)/i);
  const identifier = invoiceMatch ? invoiceMatch[1] : 'document';

  return `${date}_${identifier}`;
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
