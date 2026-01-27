// Type-safe IPC client wrapper
// This file provides type-safe access to Electron IPC API

import type { ElectronAPI } from '../../electron/preload';

/**
 * Mock ElectronAPI for browser development.
 * Returns empty/default values to prevent crashes.
 */
const mockElectronAPI: ElectronAPI = {
  // App methods
  app: {
    getVersion: async () => '0.0.0-browser',
    checkForUpdates: async () => false,
    openExternal: async () => true,
  },

  // Dialog methods
  dialog: {
    openDirectory: async () => null,
    openFile: async () => null,
    saveFile: async () => null,
  },
  
  // File operations
  fileOps: {
    readText: async () => '',
    writeText: async () => {},
  },

  // File methods
  file: {
    startMonitoring: async () => {},
    stopMonitoring: async () => {},
    processPdf: async () => ({ success: false, error: 'Running in browser mode' }),
  },

  // Profile methods
  profile: {
    getAll: async () => [],
    save: async (profile: unknown) => profile,
    delete: async () => {},
  },

  // Export/Import methods
  exportImport: {
    exportProfilesAndSettings: async () => '{}',
    importProfilesAndSettings: async () => ({ profilesImported: 0, settingsImported: 0, errors: [] }),
  },

  // Log methods
  log: {
    getAll: async () => [],
    export: async () => {},
  },

  // Email methods
  email: {
    testConnection: async () => false,
  },

  // AI methods
  ai: {
    testConnection: async () => false,
    getOpenAIModels: async () => [],
  },

  // Event methods (no-op)
  on: () => {},
  off: () => {},
};

// Check if running in Electron
const isElectron = typeof window !== 'undefined' && window.electronAPI !== undefined;

// Use real API in Electron, mock API in browser
export const ipc: ElectronAPI = isElectron ? window.electronAPI! : mockElectronAPI;

// Flag to check if running in Electron
export const isRunningInElectron = isElectron;

// Re-export types for convenience
export type { ElectronAPI } from '../../electron/preload';
