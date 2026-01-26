import { useState, useEffect } from 'react';
import { ipc } from '../lib/ipc';
import type { Profile, ProfileConfig } from '../types';

interface ProfileManagerProps {
  onProfileSelect?: (profileId: string) => void;
}

export default function ProfileManager({ onProfileSelect }: ProfileManagerProps) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedProfile, setSelectedProfile] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editingProfile, setEditingProfile] = useState<Partial<Profile> | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadProfiles();
  }, []);

  const loadProfiles = async () => {
    try {
      setIsLoading(true);
      const data = await ipc.profile.getAll() as Profile[];
      setProfiles(data);
      if (data.length > 0 && !selectedProfile) {
        setSelectedProfile(data[0].id);
        onProfileSelect?.(data[0].id);
      }
    } catch (error) {
      console.error('Failed to load profiles:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateProfile = () => {
    const newProfile: Partial<Profile> = {
      name: 'Neues Profil',
      config: {
        inputFolder: '',
        outputFolder: '',
        namingPattern: '{date}_{invoice}',
        aiProvider: 'openai',
        emailEnabled: false,
        ocrEnabled: false,
        zugferdEnabled: false,
      },
    };
    setEditingProfile(newProfile);
    setIsEditing(true);
  };

  const handleEditProfile = (profile: Profile) => {
    setEditingProfile(profile);
    setIsEditing(true);
  };

  const handleSaveProfile = async () => {
    if (!editingProfile) return;

    try {
      await ipc.profile.save(editingProfile);
      setIsEditing(false);
      setEditingProfile(null);
      await loadProfiles();
    } catch (error) {
      console.error('Failed to save profile:', error);
      alert('Fehler beim Speichern des Profils');
    }
  };

  const handleDeleteProfile = async (id: string) => {
    if (!confirm('Profil wirklich löschen?')) return;

    try {
      await ipc.profile.delete(id);
      await loadProfiles();
      if (selectedProfile === id) {
        setSelectedProfile(null);
      }
    } catch (error) {
      console.error('Failed to delete profile:', error);
      alert('Fehler beim Löschen des Profils');
    }
  };

  const handleSelectProfile = (id: string) => {
    setSelectedProfile(id);
    onProfileSelect?.(id);
  };

  if (isLoading) {
    return (
      <div className="p-4 bg-dark-surface rounded-lg">
        <p className="text-dark-textMuted">Lade Profile...</p>
      </div>
    );
  }

  if (isEditing && editingProfile) {
    return (
      <ProfileEditor
        profile={editingProfile}
        onSave={handleSaveProfile}
        onCancel={() => {
          setIsEditing(false);
          setEditingProfile(null);
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-dark-text">Profile</h2>
        <button
          onClick={handleCreateProfile}
          disabled={profiles.length >= 4}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          + Neues Profil
        </button>
      </div>

      {profiles.length === 0 ? (
        <div className="p-8 bg-dark-surface rounded-lg text-center">
          <p className="text-dark-textMuted mb-4">Keine Profile vorhanden</p>
          <button
            onClick={handleCreateProfile}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Erstes Profil erstellen
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {profiles.map((profile) => (
            <div
              key={profile.id}
              className={`p-4 bg-dark-surface rounded-lg border-2 cursor-pointer transition-colors ${
                selectedProfile === profile.id
                  ? 'border-blue-500'
                  : 'border-dark-border hover:border-dark-textMuted'
              }`}
              onClick={() => handleSelectProfile(profile.id)}
            >
              <div className="flex justify-between items-start mb-2">
                <h3 className="text-lg font-semibold text-dark-text">{profile.name}</h3>
                <div className="flex gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEditProfile(profile);
                    }}
                    className="text-blue-400 hover:text-blue-300"
                  >
                    Bearbeiten
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteProfile(profile.id);
                    }}
                    className="text-red-400 hover:text-red-300"
                  >
                    Löschen
                  </button>
                </div>
              </div>
              <div className="text-sm text-dark-textMuted space-y-1">
                <p>Eingabe: {profile.config.inputFolder || 'Nicht gesetzt'}</p>
                <p>Ausgabe: {profile.config.outputFolder || 'Nicht gesetzt'}</p>
                <p>KI: {profile.config.aiProvider === 'openai' ? 'OpenAI' : 'Ollama'}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface ProfileEditorProps {
  profile: Partial<Profile>;
  onSave: () => void;
  onCancel: () => void;
}

function ProfileEditor({ profile, onSave, onCancel }: ProfileEditorProps) {
  const [name, setName] = useState(profile.name || '');
  const [config, setConfig] = useState<ProfileConfig>(
    profile.config || {
      inputFolder: '',
      outputFolder: '',
      namingPattern: '{date}_{invoice}',
      aiProvider: 'openai',
      emailEnabled: false,
      ocrEnabled: false,
      zugferdEnabled: false,
    }
  );

  const handleSelectFolder = async (type: 'input' | 'output') => {
    const folder = await ipc.dialog.openDirectory();
    if (folder) {
      if (type === 'input') {
        setConfig({ ...config, inputFolder: folder });
      } else {
        setConfig({ ...config, outputFolder: folder });
      }
    }
  };

  const handleSave = async () => {
    const profileToSave: Partial<Profile> = {
      id: profile.id,
      name,
      config,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    };
    await ipc.profile.save(profileToSave);
    onSave();
  };

  return (
    <div className="p-6 bg-dark-surface rounded-lg space-y-4">
      <h2 className="text-2xl font-bold text-dark-text">
        {profile.id ? 'Profil bearbeiten' : 'Neues Profil'}
      </h2>

      <div>
        <label className="block text-sm font-medium text-dark-text mb-2">Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded text-dark-text"
          placeholder="Profilname"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-dark-text mb-2">Eingabeordner</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={config.inputFolder}
            readOnly
            className="flex-1 px-3 py-2 bg-dark-bg border border-dark-border rounded text-dark-text"
          />
          <button
            onClick={() => handleSelectFolder('input')}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Auswählen
          </button>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-dark-text mb-2">Ausgabeordner</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={config.outputFolder}
            readOnly
            className="flex-1 px-3 py-2 bg-dark-bg border border-dark-border rounded text-dark-text"
          />
          <button
            onClick={() => handleSelectFolder('output')}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Auswählen
          </button>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-dark-text mb-2">Benennungsmuster</label>
        <input
          type="text"
          value={config.namingPattern}
          onChange={(e) => setConfig({ ...config, namingPattern: e.target.value })}
          className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded text-dark-text"
          placeholder="{date}_{invoice}"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-dark-text mb-2">KI-Provider</label>
        <select
          value={config.aiProvider}
          onChange={(e) => setConfig({ ...config, aiProvider: e.target.value as 'openai' | 'ollama' })}
          className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded text-dark-text"
        >
          <option value="openai">OpenAI</option>
          <option value="ollama">Ollama</option>
        </select>
      </div>

      {config.aiProvider === 'openai' && (
        <div>
          <label className="block text-sm font-medium text-dark-text mb-2">OpenAI API Key</label>
          <input
            type="password"
            value={config.aiApiKey || ''}
            onChange={(e) => setConfig({ ...config, aiApiKey: e.target.value })}
            className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded text-dark-text"
            placeholder="sk-..."
          />
        </div>
      )}

      <div className="flex gap-2">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={config.ocrEnabled}
            onChange={(e) => setConfig({ ...config, ocrEnabled: e.target.checked })}
            className="w-4 h-4"
          />
          <span className="text-dark-text">OCR aktivieren</span>
        </label>
      </div>

      <div className="flex gap-2">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={config.zugferdEnabled}
            onChange={(e) => setConfig({ ...config, zugferdEnabled: e.target.checked })}
            className="w-4 h-4"
          />
          <span className="text-dark-text">ZUGFeRD aktivieren</span>
        </label>
      </div>

      <div className="flex gap-2 justify-end">
        <button
          onClick={onCancel}
          className="px-4 py-2 bg-dark-border text-dark-text rounded hover:bg-dark-textMuted"
        >
          Abbrechen
        </button>
        <button
          onClick={handleSave}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Speichern
        </button>
      </div>
    </div>
  );
}
