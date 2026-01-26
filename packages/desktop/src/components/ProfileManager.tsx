import { useState } from "react";
import { useProfiles } from "../hooks/useProfiles";
import type { ProfileConfig } from "../types";

export function ProfileManager() {
  const { profiles, loading, saveProfile, deleteProfile } = useProfiles();
  const [editingProfile, setEditingProfile] = useState<ProfileConfig | null>(null);
  const [showForm, setShowForm] = useState(false);

  const handleSave = async (profile: ProfileConfig) => {
    try {
      await saveProfile(profile);
      setShowForm(false);
      setEditingProfile(null);
    } catch (error) {
      console.error("Failed to save profile:", error);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("Möchten Sie dieses Profil wirklich löschen?")) {
      try {
        await deleteProfile(id);
      } catch (error) {
        console.error("Failed to delete profile:", error);
      }
    }
  };

  if (loading) {
    return <div className="text-gray-400">Lade Profile...</div>;
  }

  return (
    <div className="card">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-white">Profile</h2>
        <button
          onClick={() => {
            setEditingProfile(null);
            setShowForm(true);
          }}
          className="btn-primary"
        >
          Neues Profil
        </button>
      </div>

      {showForm && (
        <ProfileForm
          profile={editingProfile}
          onSave={handleSave}
          onCancel={() => {
            setShowForm(false);
            setEditingProfile(null);
          }}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        {profiles.map((profile) => (
          <div
            key={profile.id}
            className="bg-dark-700 p-4 rounded-lg border border-dark-600"
          >
            <h3 className="text-lg font-semibold text-white mb-2">
              {profile.name}
            </h3>
            <p className="text-sm text-gray-400 mb-4">
              {profile.config.input_folder}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setEditingProfile(profile.config);
                  setShowForm(true);
                }}
                className="btn-secondary text-sm flex-1"
              >
                Bearbeiten
              </button>
              <button
                onClick={() => handleDelete(profile.id)}
                className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm"
              >
                Löschen
              </button>
            </div>
          </div>
        ))}
      </div>

      {profiles.length === 0 && !showForm && (
        <div className="text-center py-8 text-gray-400">
          Keine Profile vorhanden. Erstellen Sie Ihr erstes Profil.
        </div>
      )}
    </div>
  );
}

function ProfileForm({
  profile,
  onSave,
  onCancel,
}: {
  profile: ProfileConfig | null;
  onSave: (profile: ProfileConfig) => void;
  onCancel: () => void;
}) {
  const [formData, setFormData] = useState<ProfileConfig>(
    profile || {
      name: "",
      input_folder: "",
      output_folder: "",
      folder_structure: "none",
      ai_model: "gpt-4o-mini",
      date_format: "YYYY-MM-DD",
      filename_separator: "_",
    }
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="bg-dark-700 p-6 rounded-lg mb-6">
      <h3 className="text-xl font-bold text-white mb-4">
        {profile ? "Profil bearbeiten" : "Neues Profil"}
      </h3>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">
            Profilname
          </label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) =>
              setFormData({ ...formData, name: e.target.value })
            }
            className="input w-full"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">
            Eingabeordner
          </label>
          <input
            type="text"
            value={formData.input_folder}
            onChange={(e) =>
              setFormData({ ...formData, input_folder: e.target.value })
            }
            className="input w-full"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">
            Ausgabeordner
          </label>
          <input
            type="text"
            value={formData.output_folder}
            onChange={(e) =>
              setFormData({ ...formData, output_folder: e.target.value })
            }
            className="input w-full"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">
            Ordnerstruktur
          </label>
          <select
            value={formData.folder_structure}
            onChange={(e) =>
              setFormData({
                ...formData,
                folder_structure: e.target.value as any,
              })
            }
            className="select w-full"
          >
            <option value="none">Keine</option>
            <option value="year">Jahr</option>
            <option value="year-month">Jahr/Monat</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">
            KI-Modell
          </label>
          <select
            value={formData.ai_model}
            onChange={(e) =>
              setFormData({ ...formData, ai_model: e.target.value as any })
            }
            className="select w-full"
          >
            <option value="gpt-4o-mini">GPT-4o-mini (OpenAI)</option>
            <option value="ollama-local">Lokale KI (Ollama)</option>
            <option value="mistral-small">Mistral Small</option>
          </select>
        </div>

        {formData.ai_model !== "ollama-local" && (
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">
              API-Schlüssel
            </label>
            <input
              type="password"
              value={formData.api_key || ""}
              onChange={(e) =>
                setFormData({ ...formData, api_key: e.target.value })
              }
              className="input w-full"
            />
          </div>
        )}

        <div className="flex gap-4">
          <button type="submit" className="btn-primary flex-1">
            Speichern
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="btn-secondary flex-1"
          >
            Abbrechen
          </button>
        </div>
      </div>
    </form>
  );
}
