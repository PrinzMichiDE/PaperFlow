// Type-safe IPC client wrapper
// This file provides type-safe access to Electron IPC API

if (!window.electronAPI) {
  throw new Error('electronAPI is not available. Make sure you are running in Electron.');
}

export const ipc = window.electronAPI;

// Re-export types for convenience
export type { ElectronAPI } from '../../electron/preload';
