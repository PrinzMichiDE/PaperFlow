import { useState, useEffect } from "react";
import { api } from "../lib/api";
import type { LogEntry } from "../types";

export function LogViewer() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLogs = async () => {
    try {
      setLoading(true);
      const data = await api.getLogs(100);
      setLogs(data);
    } catch (error) {
      console.error("Failed to load logs:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
    const interval = setInterval(loadLogs, 2000); // Refresh every 2 seconds
    return () => clearInterval(interval);
  }, []);

  const handleExport = async () => {
    try {
      const { save } = await import("@tauri-apps/plugin-dialog");
      const filePath = await save({
        title: "Logs exportieren",
        defaultPath: "datei-butler-logs.txt",
        filters: [{ name: "Text", extensions: ["txt"] }],
      });

      if (filePath) {
        await api.exportLogs(filePath);
        alert("Logs erfolgreich exportiert!");
      }
    } catch (error) {
      console.error("Failed to export logs:", error);
    }
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case "error":
        return "text-red-400";
      case "warn":
        return "text-yellow-400";
      case "info":
        return "text-blue-400";
      case "debug":
        return "text-gray-400";
      default:
        return "text-gray-300";
    }
  };

  if (loading && logs.length === 0) {
    return (
      <div className="card">
        <div className="text-gray-400">Lade Logs...</div>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-white">Logs</h2>
        <button onClick={handleExport} className="btn-secondary">
          Exportieren
        </button>
      </div>

      <div className="bg-dark-900 rounded-lg p-4 max-h-96 overflow-y-auto font-mono text-sm">
        {logs.length === 0 ? (
          <div className="text-gray-400">Keine Logs vorhanden</div>
        ) : (
          logs.map((log, index) => (
            <div key={index} className="mb-2">
              <span className="text-gray-500">{log.timestamp}</span>{" "}
              <span className={getLevelColor(log.level)}>
                [{log.level.toUpperCase()}]
              </span>{" "}
              <span className="text-gray-300">{log.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
