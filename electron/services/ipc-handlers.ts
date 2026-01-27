import { ipcMain, BrowserWindow } from 'electron';
import { prisma } from './database';
import type { Profile, ProfileConfig, EmailConfig, ProcessResult, LogEntry } from './types';
import { ProfileSchema, EmailConfigSchema, validateFilePath, validateFilePaths, validateProfileId, sanitizeString, migrateProfileConfig, needsMigration } from './validation';
import { checkRateLimit } from './rate-limiter';
import { getOpenAIModels } from './ai-service';

/**
 * Get input folders from profile config (handles both old and new format)
 */
function getInputFolders(config: ProfileConfig): string[] {
  if (config.inputFolders && config.inputFolders.length > 0) {
    return config.inputFolders;
  }
  if (config.inputFolder) {
    return [config.inputFolder];
  }
  return [];
}

// Profile IPC Handlers
export function setupProfileHandlers(): void {
  ipcMain.handle('profile:get-all', async (): Promise<Profile[]> => {
    try {
      const profiles = await prisma.profile.findMany({
        orderBy: { createdAt: 'asc' },
      });
      
      const migratedProfiles: Profile[] = [];
      
      for (const profile of profiles) {
        let config = JSON.parse(profile.config) as Record<string, unknown>;
        
        // Migrate old config format if needed
        if (needsMigration(config)) {
          config = migrateProfileConfig(config);
          
          // Save migrated config back to database
          await prisma.profile.update({
            where: { id: profile.id },
            data: { config: JSON.stringify(config) },
          });
        }
        
        migratedProfiles.push({
          id: profile.id,
          name: profile.name,
          config: config as unknown as ProfileConfig,
          createdAt: profile.createdAt,
          updatedAt: profile.updatedAt,
        });
      }
      
      return migratedProfiles;
    } catch (error) {
      console.error('Error fetching profiles:', error);
      throw error;
    }
  });

  ipcMain.handle('profile:save', async (_, profile: Omit<Profile, 'id' | 'createdAt' | 'updatedAt'>): Promise<Profile> => {
    try {
      // Migrate config if needed
      let configToValidate = profile.config as unknown as Record<string, unknown>;
      if (needsMigration(configToValidate)) {
        configToValidate = migrateProfileConfig(configToValidate);
      }

      // Validate input
      const validated = ProfileSchema.parse({
        ...profile,
        name: sanitizeString(profile.name, 100),
        config: configToValidate,
      });

      // Validate all input folder paths
      const inputFolders = getInputFolders(validated.config);
      const inputPathsValidation = validateFilePaths(inputFolders);
      if (!inputPathsValidation.valid) {
        throw new Error(`Invalid input folders: ${inputPathsValidation.errors.join(', ')}`);
      }

      // Validate output folder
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

      let config = JSON.parse(profile.config) as ProfileConfig;

      // Migrate if needed
      if (needsMigration(config as unknown as Record<string, unknown>)) {
        config = migrateProfileConfig(config as unknown as Record<string, unknown>) as unknown as ProfileConfig;
      }

      // Validate all input folder paths
      const inputFolders = getInputFolders(config);
      if (inputFolders.length === 0) {
        throw new Error('No input folders configured');
      }
      
      const inputPathsValidation = validateFilePaths(inputFolders);
      if (!inputPathsValidation.valid) {
        throw new Error(`Invalid input folders: ${inputPathsValidation.errors.join(', ')}`);
      }

      // Validate output folder
      const outputPathValidation = validateFilePath(config.outputFolder);
      if (!outputPathValidation.valid) {
        throw new Error(`Invalid output folder: ${outputPathValidation.error}`);
      }

      // Import file watcher dynamically
      const { startFileWatching } = await import('./file-watcher');
      await startFileWatching(profileId, config, mainWindow);

      // Start email monitoring if enabled
      if (config.emailEnabled && config.emailConfig) {
        const { startEmailMonitoring } = await import('./email-service');
        await startEmailMonitoring(profileId, config, mainWindow);
      }
    } catch (error) {
      console.error('Error starting file monitoring:', error);
      throw error;
    }
  });

  ipcMain.handle('file:stop-monitoring', async (): Promise<void> => {
    try {
      const { stopFileWatching } = await import('./file-watcher');
      await stopFileWatching();

      // Also stop email monitoring
      const { stopEmailMonitoring } = await import('./email-service');
      await stopEmailMonitoring();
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
        return {
          success: false,
          originalPath: filePath,
          error: 'Profile not found',
        };
      }

      let config = JSON.parse(profile.config) as ProfileConfig;

      // Migrate if needed
      if (needsMigration(config as unknown as Record<string, unknown>)) {
        config = migrateProfileConfig(config as unknown as Record<string, unknown>) as unknown as ProfileConfig;
      }

      // Use the shared file processor
      const { processFile } = await import('./file-processor');
      return await processFile(filePath, profileId, config, mainWindow, { source: 'manual' });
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

// Export/Import IPC Handlers
export function setupExportImportHandlers(): void {
  /**
   * Export all profiles and settings to JSON
   */
  ipcMain.handle('export:profiles-and-settings', async (): Promise<string> => {
    try {
      // Get all profiles
      const profiles = await prisma.profile.findMany({
        orderBy: { createdAt: 'asc' },
      });

      // Get all settings
      const settings = await prisma.settings.findMany();

      // Prepare export data
      const exportData = {
        version: '1.0.0',
        exportedAt: new Date().toISOString(),
        profiles: profiles.map(profile => ({
          id: profile.id,
          name: profile.name,
          config: JSON.parse(profile.config),
          createdAt: profile.createdAt.toISOString(),
          updatedAt: profile.updatedAt.toISOString(),
        })),
        settings: settings.reduce((acc, setting) => {
          acc[setting.key] = JSON.parse(setting.value);
          return acc;
        }, {} as Record<string, unknown>),
      };

      return JSON.stringify(exportData, null, 2);
    } catch (error) {
      console.error('Error exporting profiles and settings:', error);
      throw error;
    }
  });

  /**
   * Import profiles and settings from JSON
   */
  ipcMain.handle('import:profiles-and-settings', async (_, jsonData: string, options?: { overwriteExisting?: boolean; skipSettings?: boolean }): Promise<{ profilesImported: number; settingsImported: number; errors: string[] }> => {
    const errors: string[] = [];
    let profilesImported = 0;
    let settingsImported = 0;

    try {
      // Parse JSON data
      let importData: {
        version?: string;
        exportedAt?: string;
        profiles?: Array<{
          id?: string;
          name: string;
          config: unknown;
          createdAt?: string;
          updatedAt?: string;
        }>;
        settings?: Record<string, unknown>;
      };

      try {
        importData = JSON.parse(jsonData);
      } catch (parseError) {
        throw new Error('Invalid JSON format');
      }

      // Validate structure
      if (!importData.profiles && !importData.settings) {
        throw new Error('Import data must contain profiles or settings');
      }

      // Import profiles
      if (importData.profiles && Array.isArray(importData.profiles)) {
        for (const profileData of importData.profiles) {
          try {
            // Validate profile data
            if (!profileData.name || typeof profileData.name !== 'string') {
              errors.push(`Invalid profile: missing or invalid name`);
              continue;
            }

            if (!profileData.config || typeof profileData.config !== 'object') {
              errors.push(`Invalid profile "${profileData.name}": missing or invalid config`);
              continue;
            }

            // Migrate config if needed
            let configToValidate = profileData.config as Record<string, unknown>;
            if (needsMigration(configToValidate)) {
              configToValidate = migrateProfileConfig(configToValidate);
            }

            // Validate profile
            const validated = ProfileSchema.parse({
              name: sanitizeString(profileData.name, 100),
              config: configToValidate,
            });

            // Check if profile with same name exists
            const existing = await prisma.profile.findUnique({
              where: { name: validated.name },
            });

            if (existing) {
              if (options?.overwriteExisting) {
                // Update existing profile
                await prisma.profile.update({
                  where: { id: existing.id },
                  data: {
                    config: JSON.stringify(validated.config),
                    updatedAt: new Date(),
                  },
                });
                profilesImported++;
              } else {
                errors.push(`Profile "${validated.name}" already exists. Use overwrite option to replace it.`);
              }
            } else {
              // Check profile limit
              const count = await prisma.profile.count();
              if (count >= 4) {
                errors.push(`Cannot import profile "${validated.name}": Maximum of 4 profiles allowed`);
                continue;
              }

              // Create new profile
              await prisma.profile.create({
                data: {
                  name: validated.name,
                  config: JSON.stringify(validated.config),
                },
              });
              profilesImported++;
            }
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            errors.push(`Failed to import profile "${profileData.name}": ${errorMessage}`);
          }
        }
      }

      // Import settings
      if (!options?.skipSettings && importData.settings && typeof importData.settings === 'object') {
        for (const [key, value] of Object.entries(importData.settings)) {
          try {
            // Validate key
            if (!key || typeof key !== 'string' || key.length > 100) {
              errors.push(`Invalid setting key: ${key}`);
              continue;
            }

            // Validate value can be stringified
            const valueString = JSON.stringify(value);

            // Check if setting exists
            const existing = await prisma.settings.findUnique({
              where: { key },
            });

            if (existing) {
              if (options?.overwriteExisting) {
                // Update existing setting
                await prisma.settings.update({
                  where: { key },
                  data: {
                    value: valueString,
                    updatedAt: new Date(),
                  },
                });
                settingsImported++;
              } else {
                errors.push(`Setting "${key}" already exists. Use overwrite option to replace it.`);
              }
            } else {
              // Create new setting
              await prisma.settings.create({
                data: {
                  key,
                  value: valueString,
                },
              });
              settingsImported++;
            }
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            errors.push(`Failed to import setting "${key}": ${errorMessage}`);
          }
        }
      }

      return {
        profilesImported,
        settingsImported,
        errors,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`Import failed: ${errorMessage}`);
    }
  });
}
