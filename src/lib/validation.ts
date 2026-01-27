import { z } from 'zod';

/**
 * Validation schemas for forms using Zod
 */

// Profile name validation
export const profileNameSchema = z
  .string()
  .min(1, 'Name ist erforderlich')
  .max(100, 'Name darf maximal 100 Zeichen haben')
  .regex(/^[^<>:"/\\|?*]+$/, 'Name enthält ungültige Zeichen');

// Directory path validation
export const directoryPathSchema = z
  .string()
  .min(1, 'Pfad ist erforderlich');

// File pattern validation
export const filePatternSchema = z
  .string()
  .optional()
  .refine(
    (val) => {
      if (!val) return true;
      // Check if pattern is valid
      try {
        new RegExp(val);
        return true;
      } catch {
        return false;
      }
    },
    { message: 'Ungültiges Muster (Regex)' }
  );

// OpenAI API Key validation
export const openAIApiKeySchema = z
  .string()
  .min(1, 'API-Schlüssel ist erforderlich')
  .regex(/^sk-/, 'API-Schlüssel muss mit "sk-" beginnen');

// Email validation
export const emailSchema = z
  .string()
  .email('Ungültige E-Mail-Adresse')
  .optional()
  .or(z.literal(''));

// Profile schema
export const profileSchema = z.object({
  id: z.string().optional(),
  name: profileNameSchema,
  inputDirectory: directoryPathSchema,
  outputDirectory: directoryPathSchema,
  filePattern: filePatternSchema,
  namingTemplate: z.string().optional(),
  enabled: z.boolean().default(true),
});

// Settings schema
export const settingsSchema = z.object({
  openAIApiKey: openAIApiKeySchema.optional(),
  emailNotifications: z.boolean().default(false),
  notificationEmail: emailSchema,
  autoStart: z.boolean().default(false),
  darkMode: z.boolean().default(true),
});

export type ProfileFormData = z.infer<typeof profileSchema>;
export type SettingsFormData = z.infer<typeof settingsSchema>;

/**
 * Validation result type
 */
export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  errors?: Record<string, string>;
}

/**
 * Validate data against a schema
 */
export function validate<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): ValidationResult<T> {
  const result = schema.safeParse(data);

  if (result.success) {
    return {
      success: true,
      data: result.data,
    };
  }

  const errors: Record<string, string> = {};
  result.error.errors.forEach((err) => {
    const path = err.path.join('.');
    errors[path] = err.message;
  });

  return {
    success: false,
    errors,
  };
}

/**
 * Validate a single field
 */
export function validateField(
  schema: z.ZodSchema,
  value: unknown
): { valid: boolean; message?: string } {
  const result = schema.safeParse(value);

  if (result.success) {
    return { valid: true };
  }

  return {
    valid: false,
    message: result.error.errors[0]?.message,
  };
}


