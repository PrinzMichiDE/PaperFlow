import { ipcMain, BrowserWindow } from 'electron';
import { prisma } from './database';
import type { Profile, ProfileConfig, EmailConfig, ProcessResult, LogEntry } from './types';
import { ProfileSchema, EmailConfigSchema, validateFilePath, validateProfileId, sanitizeString } from './validation';
import { checkRateLimit } from './rate-limiter';
import { getOpenAIModels } from './ai-service';

// Profile IPC Handlers
export function setupProfileHandlers(): void {
  ipcMain.handle('profile:get-all', async (): Promise<Profile[]> => {
    try {
      const profiles = await prisma.profile.findMany({
        orderBy: { createdAt: 'asc' },
      });
      
      return profiles.map((profile: { id: string; name: string; config: string; createdAt: Date; updatedAt: Date }) => ({
        ...profile,
        config: JSON.parse(profile.config) as ProfileConfig,
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
      }));
    } catch (error) {
      console.error('Error fetching profiles:', error);
      throw error;
    }
  });

  ipcMain.handle('profile:save', async (_, profile: Omit<Profile, 'id' | 'createdAt' | 'updatedAt'>): Promise<Profile> => {
    try {
      // Validate input
      const validated = ProfileSchema.parse({
        ...profile,
        name: sanitizeString(profile.name, 100),
      });

      // Validate file paths
      const inputPathValidation = validateFilePath(validated.config.inputFolder);
      if (!inputPathValidation.valid) {
        throw new Error(`Invalid input folder: ${inputPathValidation.error}`);
      }

      const outputPathValidation = validateFilePath(validated.config.outputFolder);
      if (!outputPathValidation.valid) {
        throw new Error(`Invalid output folder: ${outputPathValidation.error}`);
      }

      // Check if profile with same name exists
      const existing = await prisma.profile.findUnique({
        where: { name: validated.name },
      });

      if (existing) {
        // Update existing profile
        const updated = await prisma.profile.update({
          where: { id: existing.id },
          data: {
            config: JSON.stringify(validated.config),
            updatedAt: new Date(),
          },
        });

        return {
          ...updated,
          config: JSON.parse(updated.config) as ProfileConfig,
          createdAt: updated.createdAt,
          updatedAt: updated.updatedAt,
        };
      } else {
        // Create new profile
        // Check if we already have 4 profiles
        const count = await prisma.profile.count();
        if (count >= 4) {
          throw new Error('Maximum of 4 profiles allowed');
        }

        const created = await prisma.profile.create({
          data: {
            name: validated.name,
            config: JSON.stringify(validated.config),
          },
        });

        return {
          ...created,
          config: JSON.parse(created.config) as ProfileConfig,
          createdAt: created.createdAt,
          updatedAt: created.updatedAt,
        };
      }
    } catch (error) {
      console.error('Error saving profile:', error);
      throw error;
    }
  });

  ipcMain.handle('profile:delete', async (_, id: string): Promise<void> => {
    try {
      // Validate profile ID
      if (!validateProfileId(id)) {
        throw new Error('Invalid profile ID');
      }

      await prisma.profile.delete({
        where: { id },
      });
    } catch (error) {
      console.error('Error deleting profile:', error);
      throw error;
    }
  });
}

// Store main window reference for log broadcasting
let mainWindowRef: BrowserWindow | null = null;

// Log IPC Handlers
export function setupLogHandlers(mainWindow: BrowserWindow | null): void {
  mainWindowRef = mainWindow;

  ipcMain.handle('log:get-all', async (_, limit: number = 100): Promise<LogEntry[]> => {
    try {
      const logs = await prisma.logEntry.findMany({
        take: limit,
        orderBy: { timestamp: 'desc' },
      });

      return logs.map((log: { id: string; level: string; message: string; metadata: string | null; timestamp: Date }) => ({
        ...log,
        level: log.level as 'info' | 'warn' | 'error',
        metadata: log.metadata ? JSON.parse(log.metadata) : undefined,
        timestamp: log.timestamp,
      }));
    } catch (error) {
      console.error('Error fetching logs:', error);
      throw error;
    }
  });

  ipcMain.handle('log:export', async (_, filePath: string): Promise<void> => {
    try {
      const logs = await prisma.logEntry.findMany({
        orderBy: { timestamp: 'asc' },
      });

      const fs = await import('fs/promises');
      const content = logs.map((log: { id: string; level: string; message: string; metadata: string | null; timestamp: Date }) => 
        JSON.stringify({
          ...log,
          metadata: log.metadata ? JSON.parse(log.metadata) : undefined,
          timestamp: log.timestamp.toISOString(),
        })
      ).join('\n');

      await fs.writeFile(filePath, content, 'utf-8');
    } catch (error) {
      console.error('Error exporting logs:', error);
      throw error;
    }
  });
}

// Helper function to add log entry (exported for use by other services)
export async function addLogEntry(
  level: 'info' | 'warn' | 'error',
  message: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  try {
    const log = await prisma.logEntry.create({
      data: {
        level,
        message,
        metadata: metadata ? JSON.stringify(metadata) : null,
      },
    });

    // Send to renderer process
    if (mainWindowRef && !mainWindowRef.isDestroyed()) {
      mainWindowRef.webContents.send('log:new-entry', {
        ...log,
        metadata: log.metadata ? JSON.parse(log.metadata) : undefined,
        timestamp: log.timestamp,
      });
    }
  } catch (error) {
    console.error('Error adding log entry:', error);
  }
}

// File Monitoring Handlers
export function setupFileHandlers(mainWindow: BrowserWindow | null): void {
  ipcMain.handle('file:start-monitoring', async (_, profileId: string): Promise<void> => {
    try {
      // Validate profile ID
      if (!validateProfileId(profileId)) {
        throw new Error('Invalid profile ID');
      }

      // Get profile from database
      const profile = await prisma.profile.findUnique({
        where: { id: profileId },
      });

      if (!profile) {
        throw new Error('Profile not found');
      }

      const config = JSON.parse(profile.config) as ProfileConfig;

      // Validate config paths
      const inputPathValidation = validateFilePath(config.inputFolder);
      if (!inputPathValidation.valid) {
        throw new Error(`Invalid input folder: ${inputPathValidation.error}`);
      }

      const outputPathValidation = validateFilePath(config.outputFolder);
      if (!outputPathValidation.valid) {
        throw new Error(`Invalid output folder: ${outputPathValidation.error}`);
      }

      // Import file watcher dynamically
      const { startFileWatching } = await import('./file-watcher');
      await startFileWatching(profileId, config, mainWindow);
    } catch (error) {
      console.error('Error starting file monitoring:', error);
      throw error;
    }
  });

  ipcMain.handle('file:stop-monitoring', async (): Promise<void> => {
    try {
      const { stopFileWatching } = await import('./file-watcher');
      await stopFileWatching();
    } catch (error) {
      console.error('Error stopping file monitoring:', error);
      throw error;
    }
  });

  ipcMain.handle('file:process-pdf', async (_, filePath: string, profileId: string): Promise<ProcessResult> => {
    try {
      // Rate limiting
      const rateLimit = checkRateLimit('file:process-pdf');
      if (!rateLimit.allowed) {
        return {
          success: false,
          originalPath: filePath,
          error: 'Rate limit exceeded. Please wait before processing another file.',
        };
      }

      // Validate inputs
      if (!validateProfileId(profileId)) {
        return {
          success: false,
          originalPath: filePath,
          error: 'Invalid profile ID',
        };
      }

      const pathValidation = validateFilePath(filePath);
      if (!pathValidation.valid) {
        return {
          success: false,
          originalPath: filePath,
          error: `Invalid file path: ${pathValidation.error}`,
        };
      }

      // Get profile
      const profile = await prisma.profile.findUnique({
        where: { id: profileId },
      });

      if (!profile) {
        throw new Error('Profile not found');
      }

      const config = JSON.parse(profile.config) as ProfileConfig;

      // Import services
      const { calculateFileHash, isDuplicate, markAsProcessed } = await import('./duplicate-detector');
      const { extractPDFData } = await import('./pdf-processor');
      const { generateFilename } = await import('./ai-service');
      const path = await import('path');
      const fs = await import('fs/promises');

      // Check for duplicates
      const fileHash = await calculateFileHash(filePath);
      if (await isDuplicate(fileHash)) {
        return {
          success: false,
          originalPath: filePath,
          error: 'File already processed',
        };
      }

      // Extract PDF data
      const pdfData = await extractPDFData(filePath);

      // Check for ZUGFeRD/XRechnung data
      let hasStructuredData = false;
      if (config.zugferdEnabled || config.xrechnungEnabled) {
        const { hasZUGFeRD, hasXRechnung } = await import('./zugferd-parser').then(m => m.hasZUGFeRDData(filePath));
        if ((config.zugferdEnabled && hasZUGFeRD) || (config.xrechnungEnabled && hasXRechnung)) {
          hasStructuredData = true;
        }
      }

      // Generate filename (AI service handles fallback automatically)
      // Pass extracted data for better rule-based naming
      const extractedData = {
        text: pdfData.text,
        invoiceNumber: pdfData.invoiceNumber,
        date: pdfData.date,
        amount: pdfData.amount,
      };
      let newFilename = await generateFilename(pdfData.text, config, mainWindow, extractedData);
      
      // Preserve original file extension
      const originalExt = path.extname(filePath);
      if (!newFilename.endsWith(originalExt)) {
        newFilename = newFilename + originalExt;
      }

      // Copy or move file
      const outputPath = path.join(config.outputFolder, newFilename);
      await fs.mkdir(config.outputFolder, { recursive: true });
      
      // If file contains ZUGFeRD/XRechnung data, copy instead of move to preserve original
      if (hasStructuredData) {
        await fs.copyFile(filePath, outputPath);
      } else {
        await fs.rename(filePath, outputPath);
      }

      // Mark as processed
      await markAsProcessed(fileHash, filePath, outputPath, profileId);

      return {
        success: true,
        originalPath: filePath,
        newPath: outputPath,
        metadata: {
          invoiceNumber: pdfData.invoiceNumber,
          date: pdfData.date,
          amount: pdfData.amount,
        },
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return {
        success: false,
        originalPath: filePath,
        error: errorMessage,
      };
    }
  });
}

// Email Test Handler
export function setupEmailHandlers(): void {
  ipcMain.handle('email:test-connection', async (_, config: EmailConfig): Promise<boolean> => {
    try {
      // Rate limiting
      const rateLimit = checkRateLimit('email:test-connection');
      if (!rateLimit.allowed) {
        throw new Error('Rate limit exceeded');
      }

      // Validate email config
      const validated = EmailConfigSchema.parse(config);
      
      // Import email service dynamically to avoid loading it at startup
      const { testEmailConnection } = await import('./email-service');
      return await testEmailConnection(validated);
    } catch (error) {
      console.error('Error testing email connection:', error);
      return false;
    }
  });
}

// AI Test Handler
export function setupAIHandlers(): void {
  ipcMain.handle('ai:test-connection', async (_, apiKey: string, provider: 'openai' | 'ollama' = 'openai', customUrl?: string): Promise<boolean> => {
    try {
      // Rate limiting
      const rateLimit = checkRateLimit('ai:test-connection');
      if (!rateLimit.allowed) {
        return false;
      }

      // Validate API key format
      if (provider === 'openai' && apiKey && !apiKey.startsWith('sk-')) {
        return false;
      }

      // Sanitize API key and URL
      const sanitizedKey = sanitizeString(apiKey, 200);
      const sanitizedUrl = customUrl ? sanitizeString(customUrl, 500) : undefined;

      // Import AI service dynamically
      const { testAIConnection } = await import('./ai-service');
      return await testAIConnection(sanitizedKey, provider, sanitizedUrl);
    } catch (error) {
      console.error('Error testing AI connection:', error);
      return false;
    }
  });

  ipcMain.handle('ai:get-openai-models', async (_, apiKey: string, baseUrl?: string): Promise<string[]> => {
    try {
      // Rate limiting
      const rateLimit = checkRateLimit('ai:get-openai-models');
      if (!rateLimit.allowed) {
        return [];
      }

      // Validate API key format
      if (apiKey && !apiKey.startsWith('sk-')) {
        return [];
      }

      // Sanitize API key and URL
      const sanitizedKey = sanitizeString(apiKey, 200);
      const sanitizedUrl = baseUrl ? sanitizeString(baseUrl, 500) : undefined;

      // Get models from AI service
      return await getOpenAIModels(sanitizedKey, sanitizedUrl);
    } catch (error) {
      console.error('Error fetching OpenAI models:', error);
      return [];
    }
  });
}
