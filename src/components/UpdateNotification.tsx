import { useState, useEffect } from 'react';
import { ipc } from '../lib/ipc';

interface UpdateInfo {
  version: string;
  releaseDate?: string;
  releaseNotes?: string;
}

export default function UpdateNotification() {
  const [updateState, setUpdateState] = useState<{
    type: 'checking' | 'available' | 'downloading' | 'downloaded' | 'error' | null;
    info?: UpdateInfo;
    progress?: number;
    error?: string;
  }>({ type: null });

  useEffect(() => {
    const handleChecking = () => {
      setUpdateState({ type: 'checking' });
    };

    const handleAvailable = (_: unknown, info: UpdateInfo) => {
      setUpdateState({ type: 'available', info });
    };

    const handleDownloadProgress = (_: unknown, progress: { percent: number }) => {
      setUpdateState({ type: 'downloading', progress: progress.percent });
    };

    const handleDownloaded = (_: unknown, info: UpdateInfo) => {
      setUpdateState({ type: 'downloaded', info });
    };

    const handleError = (_: unknown, error: { message: string }) => {
      setUpdateState({ type: 'error', error: error.message });
    };

    ipc.on('update:checking', handleChecking);
    ipc.on('update:available', handleAvailable);
    ipc.on('update:download-progress', handleDownloadProgress);
    ipc.on('update:downloaded', handleDownloaded);
    ipc.on('update:error', handleError);

    return () => {
      ipc.off('update:checking', handleChecking);
      ipc.off('update:available', handleAvailable);
      ipc.off('update:download-progress', handleDownloadProgress);
      ipc.off('update:downloaded', handleDownloaded);
      ipc.off('update:error', handleError);
    };
  }, []);

  const handleCheckForUpdates = async () => {
    await ipc.app.checkForUpdates();
  };

  if (updateState.type === null) {
    return (
      <button
        onClick={handleCheckForUpdates}
        className="px-3 py-1 text-sm text-dark-textMuted hover:text-dark-text transition-colors"
      >
        Auf Updates prüfen
      </button>
    );
  }

  if (updateState.type === 'checking') {
    return (
      <div className="px-3 py-1 text-sm text-blue-400">
        Prüfe auf Updates...
      </div>
    );
  }

  if (updateState.type === 'available' && updateState.info) {
    return (
      <div className="px-3 py-2 bg-blue-900/20 border border-blue-500/50 rounded text-sm">
        <div className="flex items-center gap-2">
          <span className="text-blue-400 font-medium">
            Update verfügbar: {updateState.info.version}
          </span>
        </div>
      </div>
    );
  }

  if (updateState.type === 'downloading' && updateState.progress !== undefined) {
    return (
      <div className="px-3 py-2 bg-blue-900/20 border border-blue-500/50 rounded text-sm">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-blue-400 font-medium">Update wird heruntergeladen...</span>
          <span className="text-dark-textMuted">{updateState.progress}%</span>
        </div>
        <div className="w-full bg-dark-surface rounded-full h-1">
          <div
            className="bg-blue-600 h-1 rounded-full transition-all"
            style={{ width: `${updateState.progress}%` }}
          ></div>
        </div>
      </div>
    );
  }

  if (updateState.type === 'downloaded' && updateState.info) {
    return (
      <div className="px-3 py-2 bg-green-900/20 border border-green-500/50 rounded text-sm">
        <div className="flex items-center gap-2">
          <span className="text-green-400 font-medium">
            Update {updateState.info.version} bereit zum Installieren
          </span>
        </div>
      </div>
    );
  }

  if (updateState.type === 'error') {
    return (
      <div className="px-3 py-2 bg-red-900/20 border border-red-500/50 rounded text-sm">
        <span className="text-red-400">Update-Fehler: {updateState.error}</span>
      </div>
    );
  }

  return null;
}
