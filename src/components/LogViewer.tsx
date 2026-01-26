import { useState, useEffect } from 'react';
import { ipc } from '../lib/ipc';
import type { LogEntry } from '../types';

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

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'error':
        return 'text-red-400';
      case 'warn':
        return 'text-yellow-400';
      case 'info':
        return 'text-blue-400';
      default:
        return 'text-dark-textMuted';
    }
  };

  const getLevelBgColor = (level: string) => {
    switch (level) {
      case 'error':
        return 'bg-red-900/20 border-red-500/50';
      case 'warn':
        return 'bg-yellow-900/20 border-yellow-500/50';
      case 'info':
        return 'bg-blue-900/20 border-blue-500/50';
      default:
        return 'bg-dark-surface border-dark-border';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-dark-text">Logs</h2>
        <div className="flex gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as typeof filter)}
            className="px-3 py-2 bg-dark-surface border border-dark-border rounded text-dark-text"
          >
            <option value="all">Alle</option>
            <option value="info">Info</option>
            <option value="warn">Warnung</option>
            <option value="error">Fehler</option>
          </select>
          <button
            onClick={handleExport}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Exportieren
          </button>
          <button
            onClick={loadLogs}
            className="px-4 py-2 bg-dark-border text-dark-text rounded hover:bg-dark-textMuted"
          >
            Aktualisieren
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="p-8 bg-dark-surface rounded-lg text-center">
          <p className="text-dark-textMuted">Lade Logs...</p>
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="p-8 bg-dark-surface rounded-lg text-center">
          <p className="text-dark-textMuted">Keine Logs vorhanden</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {filteredLogs.map((log) => (
            <div
              key={log.id}
              className={`p-3 rounded border ${getLevelBgColor(log.level)}`}
            >
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`font-semibold ${getLevelColor(log.level)}`}>
                      {log.level.toUpperCase()}
                    </span>
                    <span className="text-xs text-dark-textMuted">
                      {new Date(log.timestamp).toLocaleString('de-DE')}
                    </span>
                  </div>
                  <p className="text-dark-text">{log.message}</p>
                  {log.metadata && (
                    <details className="mt-2">
                      <summary className="text-xs text-dark-textMuted cursor-pointer">
                        Details anzeigen
                      </summary>
                      <pre className="mt-2 text-xs bg-dark-bg p-2 rounded overflow-x-auto">
                        {JSON.stringify(log.metadata, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
