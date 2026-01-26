import { useState, useEffect } from 'react';
import { Play, Square, Monitor, FileText } from 'lucide-react';
import { ipc } from '../lib/ipc';
import type { Profile } from '../types';
import Card from './ui/Card';
import Button from './ui/Button';
import ProgressBar from './ui/ProgressBar';
import Badge from './ui/Badge';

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
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-dark-text">Einstellungen</h2>

      <Card variant="outlined" padding="lg">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <Monitor className="w-5 h-5 text-primary-400" />
              <h3 className="text-lg font-semibold text-dark-text">Datei-Überwachung</h3>
            </div>
            <p className="text-sm text-dark-textMuted">
              {selectedProfileId
                ? 'Überwacht den Eingabeordner auf neue PDF-Dateien'
                : 'Bitte wählen Sie zuerst ein Profil aus'}
            </p>
          </div>
          {isMonitoring ? (
            <Button
              variant="danger"
              icon={Square}
              onClick={handleStopMonitoring}
              aria-label="Überwachung stoppen"
            >
              Stoppen
            </Button>
          ) : (
            <Button
              variant="success"
              icon={Play}
              onClick={handleStartMonitoring}
              disabled={!selectedProfileId}
              aria-label="Überwachung starten"
            >
              Starten
            </Button>
          )}
        </div>

        {isMonitoring && (
          <Card variant="outlined" className="bg-success-900/20 border-success-500/50 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 bg-success-500 rounded-full animate-pulse" />
              <Badge variant="success" size="sm">Überwachung aktiv</Badge>
            </div>
          </Card>
        )}

        {processingProgress && (
          <Card variant="outlined" className="mt-4">
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-dark-text capitalize">
                  {processingProgress.stage}
                </span>
                <span className="text-sm text-dark-textMuted">
                  {processingProgress.progress}%
                </span>
              </div>
              <ProgressBar
                value={processingProgress.progress}
                variant="primary"
                size="md"
                showLabel={false}
              />
              {processingProgress.message && (
                <p className="text-xs text-dark-textMuted">{processingProgress.message}</p>
              )}
              {processingProgress.filePath && (
                <div className="flex items-center gap-2 text-xs text-dark-textMuted">
                  <FileText className="w-3 h-3 flex-shrink-0" />
                  <span className="truncate">{processingProgress.filePath}</span>
                </div>
              )}
            </div>
          </Card>
        )}
      </Card>
    </div>
  );
}
