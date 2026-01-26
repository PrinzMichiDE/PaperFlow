import { useState, useEffect } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { api } from "../lib/api";
import { useProfiles } from "../hooks/useProfiles";

export function SettingsPanel() {
  const { profiles } = useProfiles();
  const [selectedProfile, setSelectedProfile] = useState<string | null>(null);
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [inputFolder, setInputFolder] = useState("");
  const [outputFolder, setOutputFolder] = useState("");

  // Load folder paths from selected profile
  useEffect(() => {
    if (selectedProfile) {
      const profile = profiles.find((p) => p.id === selectedProfile);
      if (profile) {
        setInputFolder(profile.config.input_folder || "");
        setOutputFolder(profile.config.output_folder || "");
      }
    }
  }, [selectedProfile, profiles]);

  const handleSelectFolder = async (type: "input" | "output") => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: type === "input" ? "Eingabeordner wählen" : "Ausgabeordner wählen",
      });

      if (selected && typeof selected === "string") {
        if (type === "input") {
          setInputFolder(selected);
        } else {
          setOutputFolder(selected);
        }
      }
    } catch (error) {
      console.error("Failed to select folder:", error);
    }
  };

  const handleStartMonitoring = async () => {
    if (!selectedProfile || !inputFolder) {
      alert("Bitte wählen Sie ein Profil und einen Eingabeordner aus.");
      return;
    }

    try {
      await api.startFileMonitoring(selectedProfile, inputFolder);
      setIsMonitoring(true);
    } catch (error) {
      console.error("Failed to start monitoring:", error);
      alert("Fehler beim Starten der Überwachung");
    }
  };

  const handleStopMonitoring = async () => {
    try {
      await api.stopFileMonitoring();
      setIsMonitoring(false);
    } catch (error) {
      console.error("Failed to stop monitoring:", error);
    }
  };

  return (
    <div className="card">
      <h2 className="text-2xl font-bold text-white mb-6">Einstellungen</h2>

      <div className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Profil auswählen
          </label>
          <select
            value={selectedProfile || ""}
            onChange={(e) => setSelectedProfile(e.target.value || null)}
            className="select w-full"
            disabled={isMonitoring}
          >
            <option value="">-- Profil wählen --</option>
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Eingabeordner
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={inputFolder}
              onChange={(e) => setInputFolder(e.target.value)}
              placeholder="Ordner für PDF-Dateien"
              className="input flex-1"
              disabled={isMonitoring}
            />
            <button
              onClick={() => handleSelectFolder("input")}
              className="btn-secondary"
              disabled={isMonitoring}
            >
              Durchsuchen
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Ausgabeordner
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={outputFolder}
              onChange={(e) => setOutputFolder(e.target.value)}
              placeholder="Ordner für verarbeitete Dateien"
              className="input flex-1"
              disabled={isMonitoring}
            />
            <button
              onClick={() => handleSelectFolder("output")}
              className="btn-secondary"
              disabled={isMonitoring}
            >
              Durchsuchen
            </button>
          </div>
        </div>

        <div className="flex gap-4">
          {!isMonitoring ? (
            <button
              onClick={handleStartMonitoring}
              className="btn-primary flex-1"
              disabled={!selectedProfile || !inputFolder}
            >
              Überwachung starten
            </button>
          ) : (
            <button
              onClick={handleStopMonitoring}
              className="bg-red-600 hover:bg-red-700 text-white font-medium py-2 px-4 rounded-lg transition-colors flex-1"
            >
              Überwachung stoppen
            </button>
          )}
        </div>

        {isMonitoring && (
          <div className="bg-green-900/20 border border-green-600 rounded-lg p-4">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-green-400 font-medium">
                Überwachung aktiv
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
