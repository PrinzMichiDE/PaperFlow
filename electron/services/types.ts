// Shared types for IPC communication

export interface Profile {
  id: string;
  name: string;
  config: ProfileConfig;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Condition for rule-based output folder evaluation
 */
export interface OutputFolderCondition {
  /** Field to check (e.g., 'vendor', 'amount', 'invoiceNumber') */
  field: string;
  /** Comparison operator */
  operator: 'equals' | 'contains' | 'startsWith' | 'endsWith' | 'greaterThan' | 'lessThan' | 'matches';
  /** Value to compare against */
  value: string | number;
}

/**
 * Rule for determining output folder based on extracted data
 */
export interface OutputFolderRule {
  /** Output folder pattern (with placeholders like {year}, {vendor}, etc.) */
  pattern: string;
  /** Optional condition to evaluate - if not provided, rule always matches */
  condition?: OutputFolderCondition;
  /** Evaluation priority (lower = higher priority). Defaults to array index */
  priority?: number;
}

/**
 * Extracted data used for rule evaluation
 */
export interface ExtractedDataForRules {
  invoiceNumber?: string;
  date?: string;
  amount?: string;
  vendor?: string;
  year?: string;
  month?: string;
  text?: string;
}

export interface ProfileConfig {
  /** @deprecated Use inputFolders instead. Kept for backward compatibility */
  inputFolder?: string;
  /** Array of input folders to monitor */
  inputFolders: string[];
  /** Base output folder path */
  outputFolder: string;
  /** Optional pattern for dynamic output subfolder (e.g., '{year}/{month}') */
  outputFolderPattern?: string;
  /** Optional rules for conditional output folder routing */
  outputFolderRules?: OutputFolderRule[];
  namingPattern: string;
  aiProvider: 'openai' | 'ollama' | 'none';
  aiApiKey?: string;
  aiModel?: string;
  openaiUrl?: string;
  ollamaUrl?: string;
  emailEnabled: boolean;
  emailConfig?: EmailConfig;
  ocrEnabled: boolean;
  ocrPages?: number;
  ocrLanguages?: string[]; // Array of language codes, e.g. ['deu', 'eng', 'auto']
  zugferdEnabled: boolean;
  xrechnungEnabled?: boolean;
}

export interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
  folder: string;
  checkInterval: number; // minutes
}

export interface ProcessResult {
  success: boolean;
  originalPath: string;
  newPath?: string;
  error?: string;
  metadata?: {
    invoiceNumber?: string;
    date?: string;
    amount?: string;
  };
}

export interface LogEntry {
  id: string;
  level: 'info' | 'warn' | 'error';
  message: string;
  metadata?: Record<string, unknown>;
  timestamp: Date;
}

export interface ProcessingProgress {
  filePath: string;
  stage: 'detected' | 'processing' | 'ocr' | 'ai' | 'renaming' | 'complete' | 'error';
  progress: number; // 0-100
  message?: string;
}
