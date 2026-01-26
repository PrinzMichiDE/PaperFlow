import { app, BrowserWindow, ipcMain, dialog, shell, nativeImage } from 'electron';
import path from 'path';
import { initializeDatabase, closeDatabase } from './services/database';
import { initializeUpdater, checkForUpdates } from './services/updater';

// Declare __dirname for TypeScript (available in CommonJS after compilation)
declare const __dirname: string;

// Get app path - works in both dev and production
function getAppPath(): string {
  if (app.isPackaged) {
    return path.dirname(app.getAppPath());
  }
  // In development, use the compiled output directory
  return path.join(__dirname, '..');
}

// Keep a global reference of the window object
let mainWindow: BrowserWindow | null = null;

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

function createWindow(): void {
  // Get icon path
  let iconPath: string | undefined;
  try {
    const iconFile = process.platform === 'win32' ? 'icon.ico' : 'icon.png';
    iconPath = path.join(getAppPath(), 'build', iconFile);
    const icon = nativeImage.createFromPath(iconPath);
    if (icon.isEmpty()) {
      iconPath = undefined;
    }
  } catch {
    iconPath = undefined;
  }

  // Create the browser window
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#1a1a1a',
    icon: iconPath,
    webPreferences: {
      preload: path.join(getAppPath(), 'dist-electron', 'preload.js'),
      nodeIntegration: false, // Security: Disable node integration
      contextIsolation: true, // Security: Enable context isolation
      sandbox: false, // Note: sandbox requires more refactoring, keeping false for now
      webSecurity: true, // Security: Enable web security
      allowRunningInsecureContent: false, // Security: Disallow insecure content
      experimentalFeatures: false, // Security: Disable experimental features
    },
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    frame: true,
    show: false,
  });

  // Load the app
  if (isDev) {
    // Development: Load from Vite dev server
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    // Production: Load from built files
    mainWindow.loadFile(path.join(getAppPath(), 'dist', 'index.html'));
  }

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Handle window closed
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Set app icon
function setAppIcon(): void {
  try {
    const iconPath = path.join(getAppPath(), 'build', 'icon.png');
    const icon = nativeImage.createFromPath(iconPath);
    if (!icon.isEmpty()) {
      app.dock?.setIcon(icon); // macOS dock icon
      // Windows taskbar icon is set via electron-builder
    }
  } catch (error) {
    console.warn('Failed to set app icon:', error);
  }
}

// App event handlers
app.whenReady().then(async () => {
  // Set app icon
  setAppIcon();
  
  // Initialize database
  try {
    await initializeDatabase();
  } catch (error) {
    console.error('Failed to initialize database:', error);
    // Continue anyway - database might not be critical at startup
  }

  createWindow();
  
  // Setup IPC handlers after window is created
  setupIpcHandlers();
  
  // Initialize auto-updater (after window is created)
  initializeUpdater(mainWindow);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
      setupIpcHandlers();
      initializeUpdater(mainWindow);
    }
  });
});

app.on('window-all-closed', async () => {
  // Close database connection
  await closeDatabase();
  
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', async () => {
  // Ensure database is closed
  await closeDatabase();
});

// IPC Handlers
ipcMain.handle('app:get-version', () => {
  return app.getVersion();
});

ipcMain.handle('app:check-for-updates', () => {
  checkForUpdates();
  return true;
});

ipcMain.handle('app:open-external', async (_, url: string) => {
  try {
    await shell.openExternal(url);
    return true;
  } catch (error) {
    console.error('Error opening external URL:', error);
    return false;
  }
});

// Setup IPC handlers from services
import { setupProfileHandlers, setupLogHandlers, setupEmailHandlers, setupAIHandlers, setupFileHandlers } from './services/ipc-handlers';

// Setup handlers after window is created
function setupIpcHandlers(): void {
  setupProfileHandlers();
  setupLogHandlers(mainWindow);
  setupFileHandlers(mainWindow);
  setupEmailHandlers();
  setupAIHandlers();
}

// File dialog handlers
ipcMain.handle('dialog:open-directory', async () => {
  if (!mainWindow) return null;
  
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
  });
  
  if (result.canceled) return null;
  return result.filePaths[0];
});

ipcMain.handle('dialog:open-file', async (_, options?: Electron.OpenDialogOptions) => {
  if (!mainWindow) return null;
  
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: options?.filters || [{ name: 'All Files', extensions: ['*'] }],
    ...options,
  });
  
  if (result.canceled) return null;
  return result.filePaths[0];
});
