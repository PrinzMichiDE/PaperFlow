import { z } from "zod";

export const ProfileConfigSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  inputFolder: z.string().min(1),
  outputFolder: z.string().min(1),
  folderStructure: z.enum(["none", "year", "year-month"]),
  aiModel: z.enum(["gpt-4o-mini", "ollama-local", "mistral-small"]),
  apiKey: z.string().optional(),
  dateFormat: z.string().default("YYYY-MM-DD"),
  filenameSeparator: z.enum(["-", "_"]).default("_"),
  expertPrompt: z.string().optional(),
});

export type ProfileConfig = z.infer<typeof ProfileConfigSchema>;

export const EmailConfigSchema = z.object({
  server: z.string().min(1),
  port: z.number().int().min(1).max(65535),
  username: z.string().email(),
  password: z.string().min(1),
  folder: z.string().default("INBOX"),
});

export type EmailConfig = z.infer<typeof EmailConfigSchema>;

export interface LogEntry {
  timestamp: string;
  level: "info" | "warn" | "error" | "debug";
  message: string;
  metadata?: Record<string, unknown>;
}

export interface ProcessedFile {
  id: string;
  fileHash: string;
  originalPath: string;
  newPath: string;
  processedAt: string;
  profileId?: string;
}
