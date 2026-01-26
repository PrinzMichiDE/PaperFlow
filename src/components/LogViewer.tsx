import { useState, useEffect } from 'react';
import { Filter, Download, RefreshCw, FileText, AlertCircle, Info, AlertTriangle } from 'lucide-react';
import { ipc } from '../lib/ipc';
import type { LogEntry } from '../types';
import Card from './ui/Card';
import Button from './ui/Button';
import Badge from './ui/Badge';
import Spinner from './ui/Spinner';
import EmptyState from './ui/EmptyState';

export default function LogViewer() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'info' | 'warn' | 'error'>('all');

  useEffect(() => {
    loadLogs();
    
    // Listen for new log entries
    const handleNewLog = (entry: LogEntry) => {
      setLogs((prev) => [entry, ...prev].slice(0, 100));
    };

    ipc.on('log:new-entry', handleNewLog);

    return () => {
      ipc.off('log:new-entry', handleNewLog);
    };
  }, []);

  const loadLogs = async () => {
    try {
      setIsLoading(true);
      const data = await ipc.log.getAll(100) as LogEntry[];
      setLogs(data);
    } catch (error) {
      console.error('Failed to load logs:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      const filePath = await ipc.dialog.openFile({
        properties: ['openFile'],
        filters: [{ name: 'JSON Files', extensions: ['json'] }],
      });
      if (filePath) {
        await ipc.log.export(filePath);
        alert('Logs erfolgreich exportiert');
      }
    } catch (error) {
      console.error('Failed to export logs:', error);
      alert('Fehler beim Exportieren der Logs');
    }
  };

  const filteredLogs = filter === 'all' 
    ? logs 
    : logs.filter(log => log.level === filter);

  const getLevelBadgeVariant = (level: string): 'error' | 'warning' | 'info' | 'default' => {
    switch (level) {
      case 'error':
        return 'error';
      case 'warn':
        return 'warning';
      case 'info':
        return 'info';
      default:
        return 'default';
    }
  };

  const getLevelIcon = (level: string) => {
    switch (level) {
      case 'error':
        return AlertCircle;
      case 'warn':
        return AlertTriangle;
      case 'info':
        return Info;
      default:
        return FileText;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold text-dark-text">Logs</h2>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-textMuted pointer-events-none" />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as typeof filter)}
              className="pl-9 pr-3 py-2 bg-dark-surface border border-dark-border rounded-md text-dark-text focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 focus:ring-offset-dark-bg transition-all"
              aria-label="Log-Level filtern"
            >
              <option value="all">Alle</option>
              <option value="info">Info</option>
              <option value="warn">Warnung</option>
              <option value="error">Fehler</option>
            </select>
          </div>
          <Button
            variant="primary"
            icon={Download}
            onClick={handleExport}
            aria-label="Logs exportieren"
          >
            Exportieren
          </Button>
          <Button
            variant="secondary"
            icon={RefreshCw}
            onClick={loadLogs}
            aria-label="Logs aktualisieren"
          >
            Aktualisieren
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Card variant="outlined" padding="lg" className="flex items-center justify-center py-12">
          <div className="flex flex-col items-center gap-4">
            <Spinner size="lg" />
            <p className="text-dark-textMuted">Lade Logs...</p>
          </div>
        </Card>
      ) : filteredLogs.length === 0 ? (
        <Card variant="outlined" padding="lg">
          <EmptyState
            icon={FileText}
            title="Keine Logs vorhanden"
            description={
              filter === 'all'
                ? 'Es wurden noch keine Log-Einträge erstellt.'
                : `Keine ${filter === 'info' ? 'Info' : filter === 'warn' ? 'Warnung' : 'Fehler'}-Logs vorhanden.`
            }
          />
        </Card>
      ) : (
        <div className="space-y-2 max-h-[600px] overflow-y-auto smooth-scroll">
          {filteredLogs.map((log) => {
            const LevelIcon = getLevelIcon(log.level);
            return (
              <Card
                key={log.id}
                variant="outlined"
                padding="md"
                className={`border-l-4 ${
                  log.level === 'error'
                    ? 'border-l-error-500 bg-error-900/10'
                    : log.level === 'warn'
                    ? 'border-l-warning-500 bg-warning-900/10'
                    : 'border-l-primary-500 bg-primary-900/10'
                }`}
              >
                <div className="flex gap-3">
                  <div className="flex-shrink-0 mt-0.5">
                    <LevelIcon
                      className={`w-5 h-5 ${
                        log.level === 'error'
                          ? 'text-error-400'
                          : log.level === 'warn'
                          ? 'text-warning-400'
                          : 'text-primary-400'
                      }`}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <Badge variant={getLevelBadgeVariant(log.level)} size="sm">
                        {log.level.toUpperCase()}
                      </Badge>
                      <span className="text-xs text-dark-textMuted">
                        {new Date(log.timestamp).toLocaleString('de-DE', {
                          year: 'numeric',
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-dark-text mb-2">{log.message}</p>
                    {log.metadata && (
                      <details className="mt-2">
                        <summary className="text-xs text-dark-textMuted cursor-pointer hover:text-dark-text transition-colors">
                          Details anzeigen
                        </summary>
                        <pre className="mt-2 text-xs bg-dark-bg p-3 rounded-md overflow-x-auto border border-dark-border">
                          {JSON.stringify(log.metadata, null, 2)}
                        </pre>
                      </details>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
