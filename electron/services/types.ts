// Shared types for IPC communication

export interface Profile {
  id: string;
  name: string;
  config: ProfileConfig;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProfileConfig {
  inputFolder: string;
  outputFolder: string;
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
