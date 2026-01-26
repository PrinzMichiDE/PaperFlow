import { useState } from 'react';
import { ipc } from '../lib/ipc';
import type { Profile } from '../types';

interface SettingsPanelProps {
  selectedProfileId: string | null;
  onProfileUpdated?: () => void;
}

export default function SettingsPanel({ selectedProfileId, onProfileUpdated }: SettingsPanelProps) {
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [processingProgress, setProcessingProgress] = useState<{
    filePath: string;
    stage: string;
    progress: number;
    message?: string;
  } | null>(null);

  useEffect(() => {
    // Listen for monitoring events
    const handleMonitoringStarted = () => {
      setIsMonitoring(true);
    };

    const handleMonitoringStopped = () => {
      setIsMonitoring(false);
    };

    const handleProgress = (progress: typeof processingProgress) => {
      setProcessingProgress(progress);
    };

    ipc.on('file:monitoring-started', handleMonitoringStarted);
    ipc.on('file:monitoring-stopped', handleMonitoringStopped);
    ipc.on('processing:progress', handleProgress);

    return () => {
      ipc.off('file:monitoring-started', handleMonitoringStarted);
      ipc.off('file:monitoring-stopped', handleMonitoringStopped);
      ipc.off('processing:progress', handleProgress);
    };
  }, []);

  const handleStartMonitoring = async () => {
    if (!selectedProfileId) {
      alert('Bitte wählen Sie zuerst ein Profil aus');
      return;
    }

    try {
      await ipc.file.startMonitoring(selectedProfileId);
      setIsMonitoring(true);
    } catch (error) {
      console.error('Failed to start monitoring:', error);
      alert('Fehler beim Starten der Überwachung');
    }
  };

  const handleStopMonitoring = async () => {
    try {
      await ipc.file.stopMonitoring();
      setIsMonitoring(false);
      setProcessingProgress(null);
    } catch (error) {
      console.error('Failed to stop monitoring:', error);
      alert('Fehler beim Stoppen der Überwachung');
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-dark-text">Einstellungen</h2>

      <div className="p-4 bg-dark-surface rounded-lg">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-lg font-semibold text-dark-text">Datei-Überwachung</h3>
            <p className="text-sm text-dark-textMuted">
              {selectedProfileId
                ? 'Überwacht den Eingabeordner auf neue PDF-Dateien'
                : 'Bitte wählen Sie zuerst ein Profil aus'}
            </p>
          </div>
          {isMonitoring ? (
            <button
              onClick={handleStopMonitoring}
              className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
            >
              Stoppen
            </button>
          ) : (
            <button
              onClick={handleStartMonitoring}
              disabled={!selectedProfileId}
              className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Starten
            </button>
          )}
        </div>

        {isMonitoring && (
          <div className="mt-4 p-3 bg-green-900/20 border border-green-500/50 rounded">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-green-400 font-medium">Überwachung aktiv</span>
            </div>
          </div>
        )}

        {processingProgress && (
          <div className="mt-4 p-4 bg-dark-bg rounded border border-dark-border">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-dark-text">
                {processingProgress.stage}
              </span>
              <span className="text-sm text-dark-textMuted">
                {processingProgress.progress}%
              </span>
            </div>
            <div className="w-full bg-dark-surface rounded-full h-2 mb-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all"
                style={{ width: `${processingProgress.progress}%` }}
              ></div>
            </div>
            {processingProgress.message && (
              <p className="text-xs text-dark-textMuted">{processingProgress.message}</p>
            )}
            {processingProgress.filePath && (
              <p className="text-xs text-dark-textMuted mt-1 truncate">
                {processingProgress.filePath}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
