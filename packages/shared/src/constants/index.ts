export const APP_NAME = "DATEI-BUTLER";
export const APP_VERSION = "1.0.0";

export const FOLDER_STRUCTURES = {
  NONE: "none",
  YEAR: "year",
  YEAR_MONTH: "year-month",
} as const;

export const AI_MODELS = {
  GPT_4O_MINI: "gpt-4o-mini",
  OLLAMA_LOCAL: "ollama-local",
  MISTRAL_SMALL: "mistral-small",
} as const;

export const DATE_FORMATS = {
  YYYY_MM_DD: "YYYY-MM-DD",
  DD_MM_YYYY: "DD-MM-YYYY",
  YYYYMMDD: "YYYYMMDD",
} as const;

export const FILENAME_SEPARATORS = {
  HYPHEN: "-",
  UNDERSCORE: "_",
} as const;

export const LOG_LEVELS = {
  INFO: "info",
  WARN: "warn",
  ERROR: "error",
  DEBUG: "debug",
} as const;
