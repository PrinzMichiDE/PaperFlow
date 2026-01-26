import { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, FolderInput, FolderOutput, Brain, FileText } from 'lucide-react';
import { ipc } from '../lib/ipc';
import type { Profile, ProfileConfig } from '../types';
import Button from './ui/Button';
import Card from './ui/Card';
import Input from './ui/Input';
import EmptyState from './ui/EmptyState';
import Spinner from './ui/Spinner';
import Badge from './ui/Badge';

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
        aiProvider: 'none',
        aiModel: 'gpt-3.5-turbo',
        emailEnabled: false,
        ocrEnabled: false,
        ocrLanguages: ['deu', 'eng'],
        zugferdEnabled: false,
        xrechnungEnabled: false,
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
      <Card className="flex items-center justify-center py-12">
        <div className="flex flex-col items-center gap-4">
          <Spinner size="lg" />
          <p className="text-dark-textMuted">Lade Profile...</p>
        </div>
      </Card>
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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold text-dark-text">Profile</h2>
        <Button
          icon={Plus}
          onClick={handleCreateProfile}
          disabled={profiles.length >= 4}
          aria-label="Neues Profil erstellen"
        >
          Neues Profil
        </Button>
      </div>

      {profiles.length === 0 ? (
        <Card variant="outlined" padding="lg">
          <EmptyState
            icon={FileText}
            title="Keine Profile vorhanden"
            description="Erstellen Sie Ihr erstes Profil, um mit der automatisierten PDF-Verarbeitung zu beginnen."
            action={{
              label: 'Erstes Profil erstellen',
              onClick: handleCreateProfile,
            }}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {profiles.map((profile) => (
            <Card
              key={profile.id}
              variant="outlined"
              padding="md"
              clickable
              className={`transition-all ${
                selectedProfile === profile.id
                  ? 'border-primary-500 shadow-md'
                  : ''
              }`}
              onClick={() => handleSelectProfile(profile.id)}
            >
              <div className="flex justify-between items-start mb-3">
                <h3 className="text-lg font-semibold text-dark-text">{profile.name}</h3>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={Edit}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEditProfile(profile);
                    }}
                    aria-label={`Profil ${profile.name} bearbeiten`}
                  >
                    Bearbeiten
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    icon={Trash2}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteProfile(profile.id);
                    }}
                    aria-label={`Profil ${profile.name} löschen`}
                  >
                    Löschen
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-dark-textMuted">
                  <FolderInput className="w-4 h-4" />
                  <span className="truncate">
                    {profile.config.inputFolder || 'Nicht gesetzt'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm text-dark-textMuted">
                  <FolderOutput className="w-4 h-4" />
                  <span className="truncate">
                    {profile.config.outputFolder || 'Nicht gesetzt'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Brain className="w-4 h-4 text-dark-textMuted" />
                  <Badge 
                    variant={profile.config.aiProvider === 'none' ? 'secondary' : 'info'} 
                    size="sm"
                  >
                    {profile.config.aiProvider === 'openai' 
                      ? 'OpenAI' 
                      : profile.config.aiProvider === 'ollama' 
                      ? 'Ollama' 
                      : 'Keine KI'}
                  </Badge>
                </div>
              </div>
            </Card>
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
      aiProvider: 'none',
      aiModel: 'gpt-3.5-turbo',
      emailEnabled: false,
      ocrEnabled: false,
      zugferdEnabled: false,
    }
  );
  const [openAIModels, setOpenAIModels] = useState<string[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(false);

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

  const loadOpenAIModels = async (apiKey: string, baseUrl?: string) => {
    if (!apiKey || !apiKey.startsWith('sk-')) {
      return;
    }

    setIsLoadingModels(true);
    try {
      const models = await ipc.ai.getOpenAIModels(apiKey, baseUrl);
      setOpenAIModels(models);
    } catch (error) {
      console.error('Failed to load OpenAI models:', error);
      // Fallback to default models
      setOpenAIModels([
        'gpt-4o',
        'gpt-4o-mini',
        'gpt-4-turbo',
        'gpt-4',
        'gpt-3.5-turbo',
      ]);
    } finally {
      setIsLoadingModels(false);
    }
  };

  // Load models when API key changes
  useEffect(() => {
    if (config.aiProvider === 'openai' && config.aiApiKey) {
      const timeoutId = setTimeout(() => {
        loadOpenAIModels(config.aiApiKey || '', config.openaiUrl);
      }, 500); // Debounce API calls

      return () => clearTimeout(timeoutId);
    }
  }, [config.aiApiKey, config.openaiUrl, config.aiProvider]);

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
    <Card variant="outlined" padding="lg" className="space-y-6 animate-slideInUp">
      <h2 className="text-2xl font-bold text-dark-text">
        {profile.id ? 'Profil bearbeiten' : 'Neues Profil'}
      </h2>

      <div className="space-y-4">
        <Input
          label="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Profilname"
          required
        />

        <div>
          <label className="block text-sm font-medium text-dark-text mb-2">Eingabeordner</label>
          <div className="flex gap-2">
            <Input
              value={config.inputFolder}
              readOnly
              icon={FolderInput}
              iconPosition="left"
              className="flex-1"
            />
            <Button
              onClick={() => handleSelectFolder('input')}
              variant="secondary"
              icon={FolderInput}
            >
              Auswählen
            </Button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-dark-text mb-2">Ausgabeordner</label>
          <div className="flex gap-2">
            <Input
              value={config.outputFolder}
              readOnly
              icon={FolderOutput}
              iconPosition="left"
              className="flex-1"
            />
            <Button
              onClick={() => handleSelectFolder('output')}
              variant="secondary"
              icon={FolderOutput}
            >
              Auswählen
            </Button>
          </div>
        </div>

        <div>
          <Input
            label="Benennungsmuster"
            value={config.namingPattern}
            onChange={(e) => setConfig({ ...config, namingPattern: e.target.value })}
            placeholder="{date}_{invoice}"
            helperText="Verwenden Sie Platzhalter für dynamische Dateinamen"
          />
          <div className="mt-2 p-3 bg-dark-surface rounded-md border border-dark-border">
            <p className="text-xs font-medium text-dark-text mb-2">Verfügbare Platzhalter:</p>
            <div className="grid grid-cols-2 gap-2 text-xs text-dark-textMuted">
              <div><code className="text-primary-400">{'{date}'}</code> - Vollständiges Datum (YYYY-MM-DD)</div>
              <div><code className="text-primary-400">{'{year}'}</code> - Jahr (YYYY)</div>
              <div><code className="text-primary-400">{'{month}'}</code> - Monat (MM)</div>
              <div><code className="text-primary-400">{'{day}'}</code> - Tag (DD)</div>
              <div><code className="text-primary-400">{'{yearMonth}'}</code> - Jahr-Monat (YYYY-MM)</div>
              <div><code className="text-primary-400">{'{invoice}'}</code> - Rechnungsnummer</div>
              <div><code className="text-primary-400">{'{vendor}'}</code> - Lieferantenname</div>
              <div><code className="text-primary-400">{'{vendorShort}'}</code> - Kurzform (3-5 Zeichen)</div>
              <div><code className="text-primary-400">{'{supplier}'}</code> - Lieferant (ZUGFeRD/XRechnung)</div>
              <div><code className="text-primary-400">{'{supplierShort}'}</code> - Lieferant kurz</div>
              <div><code className="text-primary-400">{'{buyer}'}</code> - Käufer (ZUGFeRD/XRechnung)</div>
              <div><code className="text-primary-400">{'{buyerShort}'}</code> - Käufer kurz</div>
              <div><code className="text-primary-400">{'{amount}'}</code> - Betrag</div>
              <div><code className="text-primary-400">{'{currency}'}</code> - Währung (ZUGFeRD/XRechnung)</div>
              <div><code className="text-primary-400">{'{type}'}</code> - Typ (ZUGFeRD/XRechnung)</div>
              <div><code className="text-primary-400">{'{timestamp}'}</code> - Zeitstempel</div>
            </div>
            <p className="text-xs text-dark-textMuted mt-2">
              Beispiel: <code className="text-primary-400">{'{year}'}/{'{month}'}/{'{vendorShort}'}_{'{invoice}'}</code>
            </p>
            <p className="text-xs text-dark-textMuted mt-1">
              <strong>ZUGFeRD/XRechnung:</strong> Wenn strukturierte Daten vorhanden sind, werden zusätzliche Platzhalter wie <code className="text-primary-400">{'{supplier}'}</code>, <code className="text-primary-400">{'{buyer}'}</code>, <code className="text-primary-400">{'{currency}'}</code> verfügbar.
            </p>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-dark-text mb-2">KI-Provider</label>
          <select
            value={config.aiProvider}
            onChange={(e) => setConfig({ ...config, aiProvider: e.target.value as 'openai' | 'ollama' | 'none' })} 
            className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-md text-dark-text focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 focus:ring-offset-dark-bg transition-all"
          >
            <option value="none">Keine KI (Regelbasiert)</option>
            <option value="openai">OpenAI</option>
            <option value="ollama">Ollama</option>
          </select>
          <p className="text-xs text-dark-textMuted mt-1">
            {config.aiProvider === 'none' 
              ? 'Dateinamen werden regelbasiert aus Dokumentinhalt generiert (Datum, Rechnungsnummer, etc.)'
              : 'KI wird verwendet, um intelligente Dateinamen zu generieren'}
          </p>
        </div>

        {config.aiProvider === 'openai' && (
          <>
            <Input
              label="OpenAI API Key"
              type="password"
              value={config.aiApiKey || ''}
              onChange={(e) => setConfig({ ...config, aiApiKey: e.target.value })}
              placeholder="sk-..."
              helperText="Ihr API-Key wird sicher gespeichert"
            />
            <Input
              label="OpenAI Custom URL (optional)"
              type="url"
              value={config.openaiUrl || ''}
              onChange={(e) => setConfig({ ...config, openaiUrl: e.target.value })}
              placeholder="https://api.openai.com"
              helperText="Leer lassen für Standard OpenAI API. Für Custom Endpoints (z.B. OpenAI-compatible APIs)"
            />
            <div>
              <label className="block text-sm font-medium text-dark-text mb-2">
                OpenAI Model
                {isLoadingModels && (
                  <span className="ml-2 text-xs text-dark-textMuted">(Lade Modelle...)</span>
                )}
              </label>
              {openAIModels.length > 0 ? (
                <select
                  value={config.aiModel || 'gpt-3.5-turbo'}
                  onChange={(e) => setConfig({ ...config, aiModel: e.target.value })}
                  className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-md text-dark-text focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 focus:ring-offset-dark-bg transition-all"
                >
                  {openAIModels.map((model) => (
                    <option key={model} value={model}>
                      {model}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={config.aiModel || 'gpt-3.5-turbo'}
                  onChange={(e) => setConfig({ ...config, aiModel: e.target.value })}
                  placeholder="gpt-3.5-turbo"
                  className="w-full px-3 py-2 bg-dark-bg border border-dark-border rounded-md text-dark-text focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 focus:ring-offset-dark-bg transition-all"
                />
              )}
              <p className="text-xs text-dark-textMuted mt-1">
                {openAIModels.length > 0
                  ? 'Verfügbare Modelle wurden automatisch geladen'
                  : 'Geben Sie den Modellnamen manuell ein (z.B. gpt-4, gpt-3.5-turbo)'}
              </p>
            </div>
          </>
        )}

        {config.aiProvider === 'ollama' && (
          <>
            <Input
              label="Ollama URL (optional)"
              type="url"
              value={config.ollamaUrl || ''}
              onChange={(e) => setConfig({ ...config, ollamaUrl: e.target.value })}
              placeholder="http://localhost:11434"
              helperText="Standard: http://localhost:11434"
            />
            <Input
              label="Ollama Model"
              value={config.aiModel || 'llama2'}
              onChange={(e) => setConfig({ ...config, aiModel: e.target.value })}
              placeholder="llama2"
              helperText="Modellname für Ollama"
            />
          </>
        )}

        <div className="space-y-4">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={config.ocrEnabled}
              onChange={(e) => setConfig({ ...config, ocrEnabled: e.target.checked })}
              className="w-4 h-4 rounded border-dark-border text-primary-600 focus:ring-primary-500"
            />
            <span className="text-dark-text">OCR aktivieren</span>
          </label>

          {config.ocrEnabled && (
            <div className="ml-7 space-y-2">
              <label className="block text-sm font-medium text-dark-text">
                OCR-Sprachen
              </label>
              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 bg-dark-surface rounded-md border border-dark-border">
                {Object.entries({
                  'deu': 'Deutsch',
                  'eng': 'English',
                  'fra': 'Français',
                  'spa': 'Español',
                  'ita': 'Italiano',
                  'nld': 'Nederlands',
                  'pol': 'Polski',
                  'por': 'Português',
                  'rus': 'Русский',
                  'chi_sim': '中文 (简体)',
                  'chi_tra': '中文 (繁體)',
                  'jpn': '日本語',
                  'kor': '한국어',
                  'auto': 'Automatisch erkennen',
                }).map(([code, name]) => (
                  <label key={code} className="flex items-center gap-2 cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={(config.ocrLanguages || ['deu', 'eng']).includes(code)}
                      onChange={(e) => {
                        const current = config.ocrLanguages || ['deu', 'eng'];
                        const updated = e.target.checked
                          ? [...current, code]
                          : current.filter(l => l !== code);
                        setConfig({ ...config, ocrLanguages: updated.length > 0 ? updated : ['deu', 'eng'] });
                      }}
                      className="w-3 h-3 rounded border-dark-border text-primary-600 focus:ring-primary-500"
                    />
                    <span className="text-dark-textMuted">{name}</span>
                  </label>
                ))}
              </div>
              <p className="text-xs text-dark-textMuted">
                Mehrere Sprachen können gleichzeitig aktiviert werden. "Automatisch erkennen" verwendet alle Sprachen.
              </p>
            </div>
          )}

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={config.zugferdEnabled}
              onChange={(e) => setConfig({ ...config, zugferdEnabled: e.target.checked })}
              className="w-4 h-4 rounded border-dark-border text-primary-600 focus:ring-primary-500"
            />
            <span className="text-dark-text">ZUGFeRD aktivieren</span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={config.xrechnungEnabled || false}
              onChange={(e) => setConfig({ ...config, xrechnungEnabled: e.target.checked })}
              className="w-4 h-4 rounded border-dark-border text-primary-600 focus:ring-primary-500"
            />
            <span className="text-dark-text">XRechnung aktivieren</span>
          </label>
          <p className="text-xs text-dark-textMuted ml-7">
            ZUGFeRD und XRechnung sind strukturierte Rechnungsformate. Wenn aktiviert, werden diese automatisch erkannt und für die Dateinamensgenerierung verwendet.
          </p>
        </div>
      </div>

      <div className="flex gap-3 justify-end pt-4 border-t border-dark-border">
        <Button variant="secondary" onClick={onCancel}>
          Abbrechen
        </Button>
        <Button variant="primary" onClick={handleSave}>
          Speichern
        </Button>
      </div>
    </Card>
  );
}
