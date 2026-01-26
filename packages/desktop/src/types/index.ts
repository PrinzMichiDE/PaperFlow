export interface Profile {
  id: string;
  name: string;
  config: ProfileConfig;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileConfig {
  id?: string;
  name: string;
  input_folder: string;
  output_folder: string;
  folder_structure: "none" | "year" | "year-month";
  ai_model: "gpt-4o-mini" | "ollama-local" | "mistral-small";
  api_key?: string;
  date_format: string;
  filename_separator: "-" | "_";
  expert_prompt?: string;
}

export interface LogEntry {
  timestamp: string;
  level: "info" | "warn" | "error" | "debug";
  message: string;
}
