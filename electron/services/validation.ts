import { z } from 'zod';
import path from 'path';
import { app } from 'electron';

// Output folder condition schema
export const OutputFolderConditionSchema = z.object({
  field: z.string().min(1),
  operator: z.enum(['equals', 'contains', 'startsWith', 'endsWith', 'greaterThan', 'lessThan', 'matches']),
  value: z.union([z.string(), z.number()]),
});

// Output folder rule schema
export const OutputFolderRuleSchema = z.object({
  pattern: z.string().min(1),
  condition: OutputFolderConditionSchema.optional(),
  priority: z.number().int().min(0).optional(),
});

// Profile validation schemas
export const ProfileConfigSchema = z.object({
  // Deprecated: kept for backward compatibility
  inputFolder: z.string().optional(),
  // New: array of input folders
  inputFolders: z.array(z.string().min(1)).min(1, 'At least one input folder is required'),
  outputFolder: z.string().min(1, 'Output folder is required'),
  // Dynamic output folder pattern
  outputFolderPattern: z.string().optional(),
  // Rule-based output folder routing
  outputFolderRules: z.array(OutputFolderRuleSchema).optional(),
  namingPattern: z.string().default('{date}_{invoice}'),
  aiProvider: z.enum(['openai', 'ollama', 'none']).default('none'),
  aiApiKey: z.string().optional(),
  aiModel: z.string().optional(),
  openaiUrl: z.string().url().optional().or(z.literal('')),
  ollamaUrl: z.string().url().optional().or(z.literal('')),
  emailEnabled: z.boolean().default(false),
  emailConfig: z.object({
    host: z.string().min(1),
    port: z.number().int().min(1).max(65535),
    secure: z.boolean(),
    username: z.string().min(1),
    password: z.string().min(1),
    folder: z.string().min(1),
    checkInterval: z.number().int().min(1),
  }).optional(),
  ocrEnabled: z.boolean().default(false),
  ocrPages: z.number().int().min(1).max(10).optional(),
  ocrLanguages: z.array(z.string()).optional().default(['deu', 'eng']),
  zugferdEnabled: z.boolean().default(false),
  xrechnungEnabled: z.boolean().optional().default(false),
});

export const ProfileSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1, 'Profile name is required').max(100),
  config: ProfileConfigSchema,
  createdAt: z.date().or(z.string()).optional(),
  updatedAt: z.date().or(z.string()).optional(),
});

export const EmailConfigSchema = z.object({
  host: z.string().min(1),
  port: z.number().int().min(1).max(65535),
  secure: z.boolean(),
  username: z.string().email().or(z.string().min(1)),
  password: z.string().min(1),
  folder: z.string().min(1),
  checkInterval: z.number().int().min(1).max(1440), // Max 24 hours
});

/**
 * Validate and sanitize file path
 */
export function validateFilePath(filePath: string): { valid: boolean; sanitized?: string; error?: string } {
  try {
    // Resolve to absolute path
    const resolved = path.resolve(filePath);
    
    // Check for path traversal attempts
    if (resolved.includes('..')) {
      return { valid: false, error: 'Path traversal detected' };
    }

    // In production, restrict to user's home directory or app data
    if (app.isPackaged) {
      const userDataPath = app.getPath('userData');
      const homePath = app.getPath('home');
      
      // Allow paths within user data or home directory
      if (!resolved.startsWith(userDataPath) && !resolved.startsWith(homePath)) {
        // Allow if it's a subdirectory of home
        const relativeToHome = path.relative(homePath, resolved);
        if (relativeToHome.startsWith('..')) {
          return { valid: false, error: 'Path outside allowed directories' };
        }
      }
    }

    return { valid: true, sanitized: resolved };
  } catch (error) {
    return { valid: false, error: 'Invalid path' };
  }
}

/**
 * Validate profile ID
 */
export function validateProfileId(profileId: string): boolean {
  return z.string().uuid().safeParse(profileId).success;
}

/**
 * Sanitize string input
 */
export function sanitizeString(input: string, maxLength: number = 1000): string {
  return input
    .trim()
    .substring(0, maxLength)
    .replace(/[<>]/g, ''); // Remove potential HTML tags
}

/**
 * Validate API key format
 */
export function validateApiKey(apiKey: string, provider: 'openai' | 'ollama'): boolean {
  if (provider === 'openai') {
    // OpenAI API keys start with sk-
    return apiKey.startsWith('sk-') && apiKey.length > 20;
  }
  // Ollama doesn't require API keys, but URL validation
  return true;
}

/**
 * Validate multiple file paths
 */
export function validateFilePaths(filePaths: string[]): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  for (const filePath of filePaths) {
    const result = validateFilePath(filePath);
    if (!result.valid) {
      errors.push(`${filePath}: ${result.error}`);
    }
  }
  
  return { valid: errors.length === 0, errors };
}

/**
 * Migrate old profile config format to new format
 * Converts inputFolder (string) to inputFolders (string[])
 */
export function migrateProfileConfig(config: Record<string, unknown>): Record<string, unknown> {
  const migrated = { ...config };
  
  // Migrate inputFolder to inputFolders
  if ('inputFolder' in migrated && !('inputFolders' in migrated)) {
    const inputFolder = migrated.inputFolder as string;
    if (inputFolder && typeof inputFolder === 'string') {
      migrated.inputFolders = [inputFolder];
    } else {
      migrated.inputFolders = [];
    }
  }
  
  // Ensure inputFolders is always an array
  if (!('inputFolders' in migrated) || !Array.isArray(migrated.inputFolders)) {
    migrated.inputFolders = [];
  }
  
  // Ensure outputFolderRules is an array if present
  if ('outputFolderRules' in migrated && !Array.isArray(migrated.outputFolderRules)) {
    migrated.outputFolderRules = [];
  }
  
  return migrated;
}

/**
 * Check if profile config needs migration
 */
export function needsMigration(config: Record<string, unknown>): boolean {
  // Needs migration if has inputFolder but no inputFolders
  return 'inputFolder' in config && !('inputFolders' in config);
}
