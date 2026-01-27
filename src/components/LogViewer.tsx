import { useState, useEffect, useCallback } from 'react';
import { Filter, Download, RefreshCw, FileText, AlertCircle, Info, AlertTriangle, ScrollText, Clock, ChevronDown } from 'lucide-react';
import { ipc } from '../lib/ipc';
import { toast } from '../lib/toast';
import type { LogEntry } from '../types';
import Card from './ui/Card';
import Button from './ui/Button';
import Badge from './ui/Badge';
import Spinner from './ui/Spinner';
import EmptyState from './ui/EmptyState';
import { SkeletonList } from './ui/Skeleton';

type FilterType = 'all' | 'info' | 'warn' | 'error';

const filterOptions: { value: FilterType; label: string; color: string }[] = [
  { value: 'all', label: 'Alle', color: 'text-dark-textMuted' },
  { value: 'info', label: 'Info', color: 'text-primary-400' },
  { value: 'warn', label: 'Warnungen', color: 'text-warning-400' },
  { value: 'error', label: 'Fehler', color: 'text-error-400' },
];

export default function LogViewer() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);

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

  const loadLogs = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await ipc.log.getAll(100) as LogEntry[];
      setLogs(data);
    } catch (error) {
      console.error('Failed to load logs:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadLogs();
    setIsRefreshing(false);
    toast.info({ title: 'Aktualisiert', message: 'Logs wurden aktualisiert.' });
  };

  const handleExport = async () => {
    try {
      const filePath = await ipc.dialog.openFile({
        properties: ['openFile'],
        filters: [{ name: 'JSON Files', extensions: ['json'] }],
      });
      if (filePath) {
        await ipc.log.export(filePath);
        toast.success({ title: 'Export erfolgreich', message: 'Die Logs wurden erfolgreich exportiert.' });
      }
    } catch (error) {
      console.error('Failed to export logs:', error);
      toast.error({ title: 'Export fehlgeschlagen', message: 'Die Logs konnten nicht exportiert werden.' });
    }
  };

  const filteredLogs = filter === 'all' 
    ? logs 
    : logs.filter(log => log.level === filter);

  const logCounts = {
    all: logs.length,
    info: logs.filter(l => l.level === 'info').length,
    warn: logs.filter(l => l.level === 'warn').length,
    error: logs.filter(l => l.level === 'error').length,
  };

  const getLevelStyles = (level: string) => {
    switch (level) {
      case 'error':
        return {
          bg: 'bg-error-500/10',
          border: 'border-l-error-500',
          icon: AlertCircle,
          iconColor: 'text-error-400',
          badgeVariant: 'error' as const,
        };
      case 'warn':
        return {
          bg: 'bg-warning-500/10',
          border: 'border-l-warning-500',
          icon: AlertTriangle,
          iconColor: 'text-warning-400',
          badgeVariant: 'warning' as const,
        };
      case 'info':
      default:
        return {
          bg: 'bg-primary-500/10',
          border: 'border-l-primary-500',
          icon: Info,
          iconColor: 'text-primary-400',
          badgeVariant: 'info' as const,
        };
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-xl bg-gradient-to-br from-warning-500/20 to-primary-500/10 border border-warning-500/20">
            <ScrollText className="w-6 h-6 text-warning-400" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-dark-text tracking-tight">Aktivitätsprotokoll</h2>
            <p className="text-sm text-dark-textMuted mt-0.5">
              {logs.length === 0 
                ? 'Keine Einträge vorhanden'
                : `${logs.length} Einträge • ${logCounts.error} Fehler • ${logCounts.warn} Warnungen`
              }
            </p>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            icon={RefreshCw}
            onClick={handleRefresh}
            loading={isRefreshing}
            size="sm"
          >
            Aktualisieren
          </Button>
          <Button
            variant="primary"
            icon={Download}
            onClick={handleExport}
            disabled={logs.length === 0}
            size="sm"
          >
            Exportieren
          </Button>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-dark-surface/60 rounded-xl border border-dark-border/30 w-fit">
        {filterOptions.map((option) => (
          <button
            key={option.value}
            onClick={() => setFilter(option.value)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 flex items-center gap-2
              ${filter === option.value
                ? 'bg-dark-surfaceHover text-dark-text shadow-sm'
                : 'text-dark-textMuted hover:text-dark-text hover:bg-dark-surfaceHover/50'
              }`}
          >
            <span>{option.label}</span>
            {logCounts[option.value] > 0 && (
              <span className={`px-1.5 py-0.5 rounded text-xs font-bold ${
                filter === option.value 
                  ? option.value === 'error' ? 'bg-error-500/20 text-error-400'
                    : option.value === 'warn' ? 'bg-warning-500/20 text-warning-400'
                    : option.value === 'info' ? 'bg-primary-500/20 text-primary-400'
                    : 'bg-dark-border text-dark-textMuted'
                  : 'bg-dark-border/50 text-dark-textMuted'
              }`}>
                {logCounts[option.value]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Logs list */}
      {isLoading ? (
        <SkeletonList count={5} />
      ) : filteredLogs.length === 0 ? (
        <div className="rounded-none border-2 border-dashed border-dark-border/50 bg-dark-surface/30">
          <EmptyState
            icon={FileText}
            title="Keine Logs vorhanden"
            description={
              filter === 'all'
                ? 'Es wurden noch keine Log-Einträge erstellt.'
                : `Keine ${filter === 'info' ? 'Info' : filter === 'warn' ? 'Warnungs' : 'Fehler'}-Einträge vorhanden.`
            }
          />
        </div>
      ) : (
        <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 -mr-2">
          {filteredLogs.map((log, index) => {
            const styles = getLevelStyles(log.level);
            const Icon = styles.icon;
            
            return (
              <div
                key={log.id}
                className={`group relative rounded-xl border-l-4 ${styles.border} ${styles.bg} 
                  bg-dark-surface/40 hover:bg-dark-surface/60 transition-all duration-200`}
                style={{ animationDelay: `${index * 0.02}s` }}
              >
                <div className="p-4">
                  <div className="flex gap-4">
                    {/* Icon */}
                    <div className={`flex-shrink-0 p-2 rounded-lg ${styles.bg}`}>
                      <Icon className={`w-5 h-5 ${styles.iconColor}`} />
                    </div>
                    
                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      {/* Header row */}
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <Badge variant={styles.badgeVariant} size="sm">
                          {log.level.toUpperCase()}
                        </Badge>
                        <div className="flex items-center gap-1.5 text-xs text-dark-textMuted">
                          <Clock className="w-3 h-3" />
                          <time>
                            {new Date(log.timestamp).toLocaleString('de-DE', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </time>
                        </div>
                      </div>
                      
                      {/* Message */}
                      <p className="text-dark-text text-sm leading-relaxed">{log.message}</p>
                      
                      {/* Metadata */}
                      {log.metadata && (
                        <details className="mt-3 group/details">
                          <summary className="flex items-center gap-1 text-xs text-dark-textMuted cursor-pointer hover:text-dark-text transition-colors">
                            <ChevronDown className="w-3 h-3 transition-transform group-open/details:rotate-180" />
                            Details anzeigen
                          </summary>
                          <pre className="mt-2 text-xs bg-dark-bg/80 p-3 rounded-lg overflow-x-auto border border-dark-border/50 text-dark-textMuted">
                            {JSON.stringify(log.metadata, null, 2)}
                          </pre>
                        </details>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
