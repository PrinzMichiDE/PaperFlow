import { useState, useEffect } from 'react';
import { Play, Square, Monitor, FileText, Settings, Activity, Zap, AlertCircle, Download, Upload, Checkbox } from 'lucide-react';
import { ipc } from '../lib/ipc';
import { toast } from '../lib/toast';
import type { Profile } from '../types';
import Card from './ui/Card';
import Button from './ui/Button';
import ProgressBar from './ui/ProgressBar';
import Badge from './ui/Badge';
import ConfirmDialog, { useConfirmDialog } from './ui/ConfirmDialog';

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
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const { confirm, dialogProps, close } = useConfirmDialog();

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
      toast.warning({ title: 'Kein Profil ausgewählt', message: 'Bitte wählen Sie zuerst ein Profil aus.' });
      return;
    }

    try {
      await ipc.file.startMonitoring(selectedProfileId);
      setIsMonitoring(true);
      toast.success({ title: 'Überwachung gestartet', message: 'Der Eingabeordner wird nun überwacht.' });
    } catch (error) {
      console.error('Failed to start monitoring:', error);
      toast.error({ title: 'Fehler', message: 'Die Überwachung konnte nicht gestartet werden.' });
    }
  };

  const handleStopMonitoring = async () => {
    try {
      await ipc.file.stopMonitoring();
      setIsMonitoring(false);
      setProcessingProgress(null);
      toast.info({ title: 'Überwachung gestoppt', message: 'Die Dateiüberwachung wurde beendet.' });
    } catch (error) {
      console.error('Failed to stop monitoring:', error);
      toast.error({ title: 'Fehler', message: 'Die Überwachung konnte nicht gestoppt werden.' });
    }
  };

  const handleExport = async () => {
    try {
      setIsExporting(true);
      
      // Get export data
      const jsonData = await ipc.exportImport.exportProfilesAndSettings();
      
      // Open file save dialog
      const filePath = await ipc.dialog.saveFile({
        filters: [
          { name: 'JSON Files', extensions: ['json'] },
          { name: 'All Files', extensions: ['*'] },
        ],
        defaultPath: `paperflow-export-${new Date().toISOString().split('T')[0]}.json`,
      });
      
      if (!filePath) {
        setIsExporting(false);
        return;
      }
      
      // Write file
      await ipc.fileOps.writeText(filePath, jsonData);
      
      toast.success({ 
        title: 'Export erfolgreich', 
        message: 'Profile und Einstellungen wurden erfolgreich exportiert.' 
      });
    } catch (error) {
      console.error('Failed to export:', error);
      toast.error({ title: 'Fehler', message: 'Der Export konnte nicht durchgeführt werden.' });
    } finally {
      setIsExporting(false);
    }
  };

  const handleImport = async () => {
    try {
      // Open file dialog
      const filePath = await ipc.dialog.openFile({
        filters: [
          { name: 'JSON Files', extensions: ['json'] },
          { name: 'All Files', extensions: ['*'] },
        ],
      });
      
      if (!filePath) {
        return;
      }
      
      // Read file content
      const jsonData = await ipc.fileOps.readText(filePath);
      
      // Show import options dialog
      let overwriteExisting = false;
      let skipSettings = false;
      
      confirm({
        title: 'Import-Optionen',
        description: 'Wie sollen vorhandene Profile und Einstellungen behandelt werden?',
        variant: 'default',
        confirmLabel: 'Importieren',
        cancelLabel: 'Abbrechen',
        customContent: (
          <div className="space-y-4 mt-4 text-left">
            <label className="flex items-center gap-3 p-3 rounded-lg bg-dark-surface/50 border border-dark-border/30 cursor-pointer hover:bg-dark-surfaceHover/50 transition-colors">
              <input
                type="checkbox"
                onChange={(e) => { overwriteExisting = e.target.checked; }}
                className="w-4 h-4 rounded border-dark-border bg-dark-surface text-primary-500 focus:ring-primary-500 focus:ring-2"
              />
              <span className="text-sm text-dark-text">Vorhandene Profile und Einstellungen überschreiben</span>
            </label>
            <label className="flex items-center gap-3 p-3 rounded-lg bg-dark-surface/50 border border-dark-border/30 cursor-pointer hover:bg-dark-surfaceHover/50 transition-colors">
              <input
                type="checkbox"
                onChange={(e) => { skipSettings = e.target.checked; }}
                className="w-4 h-4 rounded border-dark-border bg-dark-surface text-primary-500 focus:ring-primary-500 focus:ring-2"
              />
              <span className="text-sm text-dark-text">Einstellungen beim Import überspringen</span>
            </label>
          </div>
        ),
        onConfirm: async () => {
          setIsImporting(true);
          try {
            const result = await ipc.exportImport.importProfilesAndSettings(jsonData, {
              overwriteExisting,
              skipSettings,
            });
            
            if (result.errors.length > 0) {
              toast.warning({
                title: 'Import mit Warnungen',
                message: `${result.profilesImported} Profile und ${result.settingsImported} Einstellungen importiert. ${result.errors.length} Fehler aufgetreten.`,
              });
              
              // Show errors in console or additional dialog
              console.warn('Import errors:', result.errors);
            } else {
              toast.success({
                title: 'Import erfolgreich',
                message: `${result.profilesImported} Profile und ${result.settingsImported} Einstellungen wurden erfolgreich importiert.`,
              });
              
              // Reload profiles if callback is provided
              if (onProfileUpdated) {
                onProfileUpdated();
              }
            }
          } catch (error) {
            console.error('Failed to import:', error);
            toast.error({ title: 'Fehler', message: 'Der Import konnte nicht durchgeführt werden.' });
          } finally {
            setIsImporting(false);
            close();
          }
        },
      });
    } catch (error) {
      console.error('Failed to import:', error);
      toast.error({ title: 'Fehler', message: 'Die Datei konnte nicht gelesen werden.' });
    }
  };

  return (
    <div className="space-y-8">
      {/* Confirmation Dialog */}
      <ConfirmDialog {...dialogProps} />
      
      {/* Header */}
      <div className="flex items-center gap-4 pb-2">
        <div className="p-3 rounded-xl bg-gradient-to-br from-accent-500/20 to-primary-500/10 border border-accent-500/20">
          <Settings className="w-6 h-6 text-accent-400" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-dark-text tracking-tight">Einstellungen</h2>
          <p className="text-sm text-dark-textMuted mt-0.5">
            Konfigurieren Sie die Datei-Überwachung
          </p>
        </div>
      </div>

      {/* Monitoring Card */}
      <div className={`relative rounded-none overflow-hidden transition-all duration-300
        ${isMonitoring 
          ? 'bg-gradient-to-br from-success-900/30 via-dark-surface to-success-900/20 ring-2 ring-success-500/50' 
          : 'bg-dark-surface/70 border border-dark-border/40'
        }
      `}>
        {/* Animated gradient border when monitoring */}
        {isMonitoring && (
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-success-500 via-success-400 to-success-500 animate-gradient" />
        )}

        <div className="p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              {/* Status indicator */}
              <div className={`relative p-4 rounded-xl ${
                isMonitoring 
                  ? 'bg-success-500/20' 
                  : selectedProfileId
                    ? 'bg-dark-surfaceHover'
                    : 'bg-warning-500/10'
              }`}>
                {isMonitoring ? (
                  <Activity className="w-7 h-7 text-success-400" />
                ) : selectedProfileId ? (
                  <Monitor className="w-7 h-7 text-dark-textMuted" />
                ) : (
                  <AlertCircle className="w-7 h-7 text-warning-400" />
                )}
                
                {/* Pulse animation when monitoring */}
                {isMonitoring && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-4 w-4 bg-success-500" />
                  </span>
                )}
              </div>
              
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h3 className="text-xl font-bold text-dark-text">Datei-Überwachung</h3>
                  {isMonitoring && (
                    <Badge variant="success" size="sm" className="animate-pulse">
                      Aktiv
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-dark-textMuted max-w-md">
                  {isMonitoring
                    ? 'Der Eingabeordner wird überwacht. Neue PDF-Dateien werden automatisch verarbeitet.'
                    : selectedProfileId
                      ? 'Starten Sie die Überwachung, um den Eingabeordner auf neue PDF-Dateien zu prüfen.'
                      : 'Bitte wählen Sie zuerst ein Profil im Tab "Profile" aus.'}
                </p>
              </div>
            </div>
            
            {/* Action Button */}
            <div className="flex-shrink-0">
              {isMonitoring ? (
                <Button
                  variant="danger"
                  icon={Square}
                  onClick={handleStopMonitoring}
                  size="lg"
                  glow
                >
                  Stoppen
                </Button>
              ) : (
                <Button
                  variant="success"
                  icon={Play}
                  onClick={handleStartMonitoring}
                  disabled={!selectedProfileId}
                  size="lg"
                  glow
                >
                  Überwachung starten
                </Button>
              )}
            </div>
          </div>

          {/* Processing Progress */}
          {processingProgress && (
            <div className="mt-6 pt-6 border-t border-dark-border/30">
              <div className="p-4 rounded-xl bg-dark-surface/50 border border-dark-border/30">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 rounded-lg bg-primary-500/20">
                    <Zap className="w-4 h-4 text-primary-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-sm font-semibold text-dark-text capitalize">
                      {processingProgress.stage}
                    </span>
                    {processingProgress.filePath && (
                      <div className="flex items-center gap-2 text-xs text-dark-textMuted mt-0.5">
                        <FileText className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">{processingProgress.filePath}</span>
                      </div>
                    )}
                  </div>
                  <span className="text-sm font-bold text-primary-400">
                    {processingProgress.progress}%
                  </span>
                </div>
                
                <ProgressBar
                  value={processingProgress.progress}
                  variant="primary"
                  size="md"
                  showLabel={false}
                  animated
                />
                
                {processingProgress.message && (
                  <p className="text-xs text-dark-textMuted mt-3">{processingProgress.message}</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Hint when no profile selected */}
      {!selectedProfileId && (
        <div className="flex items-center gap-4 p-4 rounded-xl bg-warning-500/10 border border-warning-500/20">
          <AlertCircle className="w-5 h-5 text-warning-400 flex-shrink-0" />
          <p className="text-sm text-warning-300">
            Wählen Sie ein Profil im Tab "Profile" aus, um die Überwachung starten zu können.
          </p>
        </div>
      )}

      {/* Export/Import Section */}
      <Card variant="default" padding="lg" className="border border-dark-border/40">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 rounded-lg bg-primary-500/20">
            <FileText className="w-5 h-5 text-primary-400" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-dark-text">Daten Export/Import</h3>
            <p className="text-sm text-dark-textMuted">
              Exportieren oder importieren Sie Profile und Einstellungen als JSON-Datei
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4">
          <Button
            variant="secondary"
            icon={Download}
            onClick={handleExport}
            disabled={isExporting || isImporting}
            fullWidth
            className="sm:flex-1"
          >
            {isExporting ? 'Exportiere...' : 'Exportieren'}
          </Button>
          <Button
            variant="secondary"
            icon={Upload}
            onClick={handleImport}
            disabled={isExporting || isImporting}
            fullWidth
            className="sm:flex-1"
          >
            {isImporting ? 'Importiere...' : 'Importieren'}
          </Button>
        </div>

        <div className="mt-4 p-3 rounded-lg bg-dark-surface/30 border border-dark-border/20">
          <p className="text-xs text-dark-textMuted">
            <strong className="text-dark-text">Hinweis:</strong> Beim Export werden alle Profile und Einstellungen in eine JSON-Datei gespeichert. 
            Beim Import können Sie wählen, ob vorhandene Daten überschrieben werden sollen.
          </p>
        </div>
      </Card>
    </div>
  );
}
