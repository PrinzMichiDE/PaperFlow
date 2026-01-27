import chokidar, { FSWatcher } from 'chokidar';
import path from 'path';
import { BrowserWindow } from 'electron';
import { addLogEntry } from './ipc-handlers';
import { processFile } from './file-processor';
import { promises as fs } from 'fs';
import type { ProfileConfig } from './types';

let watcher: FSWatcher | null = null;
let currentProfileId: string | null = null;
let currentProfile: ProfileConfig | null = null;
let mainWindowRef: BrowserWindow | null = null;

/**
 * Get input folders from profile config (handles both old and new format)
 */
function getInputFolders(profile: ProfileConfig): string[] {
  // New format: inputFolders array
  if (profile.inputFolders && profile.inputFolders.length > 0) {
    return profile.inputFolders;
  }
  
  // Old format: single inputFolder (backward compatibility)
  if (profile.inputFolder) {
    return [profile.inputFolder];
  }
  
  return [];
}

/**
 * Start watching folders for new PDF files
 */
export async function startFileWatching(
  profileId: string,
  profile: ProfileConfig,
  mainWindow: BrowserWindow | null
): Promise<void> {
  if (watcher) {
    await stopFileWatching();
  }

  mainWindowRef = mainWindow;
  currentProfileId = profileId;
  currentProfile = profile;

  const watchPaths = getInputFolders(profile);

  if (watchPaths.length === 0) {
    throw new Error('No input folders configured');
  }

  // Check if all folders exist
  const missingFolders: string[] = [];
  for (const watchPath of watchPaths) {
    try {
      await fs.access(watchPath);
    } catch {
      missingFolders.push(watchPath);
    }
  }

  if (missingFolders.length > 0) {
    throw new Error(`Input folders do not exist: ${missingFolders.join(', ')}`);
  }

  // Watch all input folders
  watcher = chokidar.watch(watchPaths, {
    ignored: /(^|[\/\\])\../, // Ignore dotfiles
    persistent: true,
    ignoreInitial: true,
    awaitWriteFinish: {
      stabilityThreshold: 1000,
      pollInterval: 500,
    },
  });

  watcher.on('add', async (filePath: string) => {
    if (path.extname(filePath).toLowerCase() === '.pdf') {
      await processNewFile(filePath);
    }
  });

  watcher.on('error', (error: unknown) => {
    const errorMessage = error instanceof Error ? error.message : String(error);
    addLogEntry('error', 'File watcher error', {
      error: errorMessage,
    });
  });

  await addLogEntry('info', 'File watching started', {
    profileId,
    watchPaths,
    folderCount: watchPaths.length,
  });

  // Send event to renderer
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('file:monitoring-started', { 
      profileId,
      watchPaths,
    });
  }
}

/**
 * Stop watching folders
 */
export async function stopFileWatching(): Promise<void> {
  if (watcher) {
    await watcher.close();
    watcher = null;
    currentProfileId = null;
    currentProfile = null;

    await addLogEntry('info', 'File watching stopped');

    // Send event to renderer
    if (mainWindowRef && !mainWindowRef.isDestroyed()) {
      mainWindowRef.webContents.send('file:monitoring-stopped');
    }
  }
}

/**
 * Process a newly detected PDF file using the shared processor
 */
async function processNewFile(filePath: string): Promise<void> {
  if (!currentProfile || !currentProfileId) {
    await addLogEntry('error', 'No profile configured for file processing', { filePath });
    return;
  }

  // Use the shared file processor
  const result = await processFile(
    filePath,
    currentProfileId,
    currentProfile,
    mainWindowRef,
    { source: 'file-watcher' }
  );

  if (!result.success) {
    // Error is already logged by processFile
    return;
  }
}

/**
 * Get the current profile being watched
 */
export function getCurrentProfile(): ProfileConfig | null {
  return currentProfile;
}

/**
 * Get the current profile ID being watched
 */
export function getCurrentProfileId(): string | null {
  return currentProfileId;
}

/**
 * Check if file watching is active
 */
export function isWatching(): boolean {
  return watcher !== null;
}
