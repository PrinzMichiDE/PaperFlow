import { invoke } from "@tauri-apps/api/core";
import type { Profile, ProfileConfig, LogEntry } from "../types";

export const api = {
  async getProfiles(): Promise<Profile[]> {
    return invoke<Profile[]>("get_profiles");
  },

  async saveProfile(profile: ProfileConfig): Promise<string> {
    return invoke<string>("save_profile", { profile });
  },

  async deleteProfile(id: string): Promise<void> {
    return invoke<void>("delete_profile", { id });
  },

  async startFileMonitoring(profileId: string, watchPath: string): Promise<void> {
    return invoke<void>("start_file_monitoring", { profileId, watchPath });
  },

  async stopFileMonitoring(): Promise<void> {
    return invoke<void>("stop_file_monitoring");
  },

  async processPdfFile(path: string, profileId: string): Promise<string> {
    return invoke<string>("process_pdf_file", { path, profileId });
  },

  async getLogs(limit: number): Promise<LogEntry[]> {
    return invoke<LogEntry[]>("get_logs", { limit });
  },

  async exportLogs(path: string): Promise<void> {
    return invoke<void>("export_logs", { path });
  },

  async testEmailConnection(config: {
    server: string;
    port: number;
    username: string;
    password: string;
    folder: string;
  }): Promise<boolean> {
    return invoke<boolean>("test_email_connection", { config });
  },

  async testAiConnection(
    modelType: string,
    apiKey?: string,
    baseUrl?: string
  ): Promise<boolean> {
    return invoke<boolean>("test_ai_connection", {
      modelType,
      apiKey,
      baseUrl,
    });
  },
};
