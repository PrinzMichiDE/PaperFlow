import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // App info
  app: {
    getVersion: () => ipcRenderer.invoke('app:get-version'),
    checkForUpdates: () => ipcRenderer.invoke('app:check-for-updates'),
    openExternal: (url: string) => ipcRenderer.invoke('app:open-external', url),
  },

  // File dialogs
  dialog: {
    openDirectory: () => ipcRenderer.invoke('dialog:open-directory'),
    openFile: (options?: Electron.OpenDialogOptions) => 
      ipcRenderer.invoke('dialog:open-file', options),
    saveFile: (options?: Electron.SaveDialogOptions) =>
      ipcRenderer.invoke('dialog:save-file', options),
  },
  
  // File operations
  fileOps: {
    readText: (filePath: string) => ipcRenderer.invoke('file:read-text', filePath),
    writeText: (filePath: string, content: string) => ipcRenderer.invoke('file:write-text', filePath, content),
  },

  // File operations
  file: {
    startMonitoring: (profileId: string) => 
      ipcRenderer.invoke('file:start-monitoring', profileId),
    stopMonitoring: () => 
      ipcRenderer.invoke('file:stop-monitoring'),
    processPdf: (filePath: string, profileId: string) => 
      ipcRenderer.invoke('file:process-pdf', filePath, profileId),
  },

  // Profile management (to be implemented)
  profile: {
    getAll: () => ipcRenderer.invoke('profile:get-all'),
    save: (profile: unknown) => ipcRenderer.invoke('profile:save', profile),
    delete: (id: string) => ipcRenderer.invoke('profile:delete', id),
  },

  // Export/Import
  exportImport: {
    exportProfilesAndSettings: () => ipcRenderer.invoke('export:profiles-and-settings'),
    importProfilesAndSettings: (jsonData: string, options?: { overwriteExisting?: boolean; skipSettings?: boolean }) => 
      ipcRenderer.invoke('import:profiles-and-settings', jsonData, options),
  },

  // Logging (to be implemented)
  log: {
    getAll: (limit: number) => ipcRenderer.invoke('log:get-all', limit),
    export: (filePath: string) => ipcRenderer.invoke('log:export', filePath),
  },

  // Testing (to be implemented)
  email: {
    testConnection: (config: unknown) => 
      ipcRenderer.invoke('email:test-connection', config),
  },

  ai: {
    testConnection: (apiKey: string) => 
      ipcRenderer.invoke('ai:test-connection', apiKey),
  },

  // Event listeners
  on: (channel: string, callback: (...args: unknown[]) => void) => {
    const validChannels = [
      'file:new-file-detected',
      'file:monitoring-started',
      'file:monitoring-stopped',
      'log:new-entry',
      'processing:progress',
      'update:checking',
      'update:available',
      'update:not-available',
      'update:error',
      'update:download-progress',
      'update:downloaded',
    ];
    
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, (_event, ...args) => callback(...args));
    }
  },

  off: (channel: string, callback: (...args: unknown[]) => void) => {
    ipcRenderer.removeListener(channel, callback);
  },
});

// Type definitions for TypeScript
export type ElectronAPI = {
  app: {
    getVersion: () => Promise<string>;
    checkForUpdates: () => Promise<boolean>;
    openExternal: (url: string) => Promise<boolean>;
  };
  dialog: {
    openDirectory: () => Promise<string | null>;
    openFile: (options?: Electron.OpenDialogOptions) => Promise<string | null>;
    saveFile: (options?: Electron.SaveDialogOptions) => Promise<string | null>;
  };
  fileOps: {
    readText: (filePath: string) => Promise<string>;
    writeText: (filePath: string, content: string) => Promise<void>;
  };
  file: {
    startMonitoring: (profileId: string) => Promise<void>;
    stopMonitoring: () => Promise<void>;
    processPdf: (path: string, profileId: string) => Promise<unknown>;
  };
  profile: {
    getAll: () => Promise<unknown[]>;
    save: (profile: unknown) => Promise<unknown>;
    delete: (id: string) => Promise<void>;
  };
  exportImport: {
    exportProfilesAndSettings: () => Promise<string>;
    importProfilesAndSettings: (jsonData: string, options?: { overwriteExisting?: boolean; skipSettings?: boolean }) => Promise<{ profilesImported: number; settingsImported: number; errors: string[] }>;
  };
  log: {
    getAll: (limit: number) => Promise<unknown[]>;
    export: (filePath: string) => Promise<void>;
  };
  email: {
    testConnection: (config: unknown) => Promise<boolean>;
  };
  ai: {
    testConnection: (apiKey: string, provider?: 'openai' | 'ollama', customUrl?: string) => Promise<boolean>;
    getOpenAIModels: (apiKey: string, baseUrl?: string) => Promise<string[]>;
  };
  on: (channel: string, callback: (...args: unknown[]) => void) => void;
  off: (channel: string, callback: (...args: unknown[]) => void) => void;
};

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
