import { autoUpdater } from 'electron-updater';
import { app, dialog, BrowserWindow } from 'electron';
import { addLogEntry } from './ipc-handlers';

let mainWindowRef: BrowserWindow | null = null;

/**
 * Initialize auto-updater
 */
export function initializeUpdater(mainWindow: BrowserWindow | null): void {
  mainWindowRef = mainWindow;

  // Configure auto-updater
  autoUpdater.autoDownload = false; // Don't auto-download, ask user first
  autoUpdater.autoInstallOnAppQuit = true; // Install on quit if update is downloaded

  // Set update check interval (check every 4 hours)
  setInterval(() => {
    if (app.isPackaged && !isDev()) {
      autoUpdater.checkForUpdates().catch((error) => {
        console.error('Update check failed:', error);
      });
    }
  }, 4 * 60 * 60 * 1000); // 4 hours

  // Check for updates on app start (after 30 seconds delay)
  if (app.isPackaged && !isDev()) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch((error) => {
        console.error('Initial update check failed:', error);
      });
    }, 30000); // 30 seconds delay
  }

  // Event handlers
  autoUpdater.on('checking-for-update', () => {
    addLogEntry('info', 'Checking for updates...');
    if (mainWindowRef && !mainWindowRef.isDestroyed()) {
      mainWindowRef.webContents.send('update:checking');
    }
  });

  autoUpdater.on('update-available', (info) => {
    addLogEntry('info', 'Update available', { version: info.version });
    
    if (mainWindowRef && !mainWindowRef.isDestroyed()) {
      mainWindowRef.webContents.send('update:available', {
        version: info.version,
        releaseDate: info.releaseDate,
        releaseNotes: info.releaseNotes,
      });
    }

    // Show dialog to user
    if (mainWindowRef && !mainWindowRef.isDestroyed()) {
      dialog
        .showMessageBox(mainWindowRef, {
          type: 'info',
          title: 'Update verfügbar',
          message: `Eine neue Version (${info.version}) ist verfügbar.`,
          detail: 'Möchten Sie jetzt aktualisieren?',
          buttons: ['Jetzt aktualisieren', 'Später'],
          defaultId: 0,
          cancelId: 1,
        })
        .then((result) => {
          if (result.response === 0) {
            // User wants to update now
            autoUpdater.downloadUpdate().catch((error) => {
              console.error('Update download failed:', error);
              addLogEntry('error', 'Update download failed', { error: error.message });
              
              if (mainWindowRef && !mainWindowRef.isDestroyed()) {
                dialog.showErrorBox(
                  'Update-Fehler',
                  'Der Download des Updates ist fehlgeschlagen. Bitte versuchen Sie es später erneut.'
                );
              }
            });
          }
        });
    }
  });

  autoUpdater.on('update-not-available', (info) => {
    addLogEntry('info', 'No update available', { version: info.version });
    
    if (mainWindowRef && !mainWindowRef.isDestroyed()) {
      mainWindowRef.webContents.send('update:not-available');
    }
  });

  autoUpdater.on('error', (error) => {
    console.error('Auto-updater error:', error);
    addLogEntry('error', 'Update error', { error: error.message });
    
    if (mainWindowRef && !mainWindowRef.isDestroyed()) {
      mainWindowRef.webContents.send('update:error', { message: error.message });
    }
  });

  autoUpdater.on('download-progress', (progressObj) => {
    const percent = Math.round(progressObj.percent);
    
    if (mainWindowRef && !mainWindowRef.isDestroyed()) {
      mainWindowRef.webContents.send('update:download-progress', {
        percent,
        transferred: progressObj.transferred,
        total: progressObj.total,
      });
    }
  });

  autoUpdater.on('update-downloaded', (info) => {
    addLogEntry('info', 'Update downloaded', { version: info.version });
    
    if (mainWindowRef && !mainWindowRef.isDestroyed()) {
      mainWindowRef.webContents.send('update:downloaded', {
        version: info.version,
        releaseDate: info.releaseDate,
        releaseNotes: info.releaseNotes,
      });

      // Show dialog to restart
      dialog
        .showMessageBox(mainWindowRef, {
          type: 'info',
          title: 'Update heruntergeladen',
          message: `Update ${info.version} wurde heruntergeladen.`,
          detail: 'Die App wird nach dem Neustart aktualisiert. Jetzt neu starten?',
          buttons: ['Jetzt neu starten', 'Später'],
          defaultId: 0,
          cancelId: 1,
        })
        .then((result) => {
          if (result.response === 0) {
            autoUpdater.quitAndInstall(false, true);
          }
        });
    }
  });
}

/**
 * Check for updates manually
 */
export function checkForUpdates(): void {
  if (app.isPackaged && !isDev()) {
    autoUpdater.checkForUpdates().catch((error) => {
      console.error('Manual update check failed:', error);
      addLogEntry('error', 'Manual update check failed', { error: error.message });
    });
  } else {
    addLogEntry('info', 'Update check skipped (development mode)');
  }
}

function isDev(): boolean {
  return process.env.NODE_ENV === 'development' || !app.isPackaged;
}
