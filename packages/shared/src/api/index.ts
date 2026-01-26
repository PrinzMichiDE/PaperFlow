// API client types and utilities
// Will be implemented per platform (Tauri commands for desktop, HTTP client for mobile)

export interface ApiClient {
  getProfiles(): Promise<unknown[]>;
  saveProfile(profile: unknown): Promise<string>;
  deleteProfile(id: string): Promise<void>;
  startFileMonitoring(profileId: string): Promise<void>;
  stopFileMonitoring(): Promise<void>;
  processPdfFile(path: string, profileId: string): Promise<string>;
  getLogs(limit: number): Promise<unknown[]>;
  exportLogs(path: string): Promise<void>;
  testEmailConnection(config: unknown): Promise<boolean>;
  testAiConnection(apiKey: string): Promise<boolean>;
}
