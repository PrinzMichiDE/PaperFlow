import { useState, useEffect, useCallback, useMemo, memo } from 'react';
import { Plus, Edit, Trash2, FolderInput, FolderOutput, Brain, FileText, Sparkles, ChevronRight, X, Settings, Layers, Zap, Eye, Globe, Receipt, Check, MoreHorizontal, Info, Layout, Cpu, Scan, Upload } from 'lucide-react';
import { ipc } from '../lib/ipc';
import { toast } from '../lib/toast';
import type { Profile, ProfileConfig, OutputFolderRule, OutputFolderCondition } from '../types';
import Button from './ui/Button';
import Card from './ui/Card';
import Input from './ui/Input';
import EmptyState from './ui/EmptyState';
import Spinner from './ui/Spinner';
import Badge from './ui/Badge';
import Toggle from './ui/Toggle';
import { SkeletonCard } from './ui/Skeleton';
import ConfirmDialog, { useConfirmDialog } from './ui/ConfirmDialog';
import Tooltip from './ui/Tooltip';

interface ProfileManagerProps {
  onProfileSelect?: (profileId: string) => void;
}

/**
 * Migrate old config format to new format
 */
function migrateConfig(config: ProfileConfig): ProfileConfig {
  const migrated = { ...config };
  
  // Migrate inputFolder to inputFolders
  if (!migrated.inputFolders || migrated.inputFolders.length === 0) {
    if (migrated.inputFolder) {
      migrated.inputFolders = [migrated.inputFolder];
    } else {
      migrated.inputFolders = [];
    }
  }
  
  return migrated;
}

export default function ProfileManager({ onProfileSelect }: ProfileManagerProps) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedProfile, setSelectedProfile] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editingProfile, setEditingProfile] = useState<Partial<Profile> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isImporting, setIsImporting] = useState(false);
  const { confirm, dialogProps, close } = useConfirmDialog();

  const loadProfiles = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await ipc.profile.getAll() as Profile[];
      // Migrate configs
      const migratedData = data.map(p => ({
        ...p,
        config: migrateConfig(p.config),
      }));
      setProfiles(migratedData);
      if (migratedData.length > 0 && !selectedProfile) {
        setSelectedProfile(migratedData[0].id);
        onProfileSelect?.(migratedData[0].id);
      }
    } catch (error) {
      console.error('Failed to load profiles:', error);
    } finally {
      setIsLoading(false);
    }
  }, [selectedProfile, onProfileSelect]);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  const handleCreateProfile = useCallback(() => {
    const newProfile: Partial<Profile> = {
      name: 'Neues Profil',
      config: {
        inputFolders: [],
        outputFolder: '',
        outputFolderPattern: '',
        outputFolderRules: [],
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
  }, []);

  const handleEditProfile = useCallback((profile: Profile) => {
    setEditingProfile({
      ...profile,
      config: migrateConfig(profile.config),
    });
    setIsEditing(true);
  }, []);

  const handleSaveProfile = useCallback(async () => {
    if (!editingProfile) return;

    try {
      await ipc.profile.save(editingProfile);
      setIsEditing(false);
      setEditingProfile(null);
      await loadProfiles();
      toast.success({ title: 'Profil gespeichert', message: 'Das Profil wurde erfolgreich gespeichert.' });
    } catch (error) {
      console.error('Failed to save profile:', error);
      toast.error({ title: 'Fehler', message: 'Das Profil konnte nicht gespeichert werden.' });
    }
  }, [editingProfile, loadProfiles]);

  const handleDeleteProfile = useCallback((id: string) => {
    confirm({
      title: 'Profil löschen?',
      description: 'Möchten Sie dieses Profil wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.',
      variant: 'danger',
      confirmLabel: 'Löschen',
      cancelLabel: 'Abbrechen',
      onConfirm: async () => {
        try {
          await ipc.profile.delete(id);
          await loadProfiles();
          if (selectedProfile === id) {
            setSelectedProfile(null);
          }
          toast.success({ title: 'Profil gelöscht', message: 'Das Profil wurde erfolgreich gelöscht.' });
        } catch (error) {
          console.error('Failed to delete profile:', error);
          toast.error({ title: 'Fehler', message: 'Das Profil konnte nicht gelöscht werden.' });
        }
      },
    });
  }, [confirm, loadProfiles, selectedProfile]);

  const handleSelectProfile = useCallback((id: string) => {
    setSelectedProfile(id);
    onProfileSelect?.(id);
  }, [onProfileSelect]);

  const handleImport = useCallback(async () => {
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
      let skipSettings = true; // Default: Skip settings when importing from profile manager
      
      confirm({
        title: 'Profile importieren',
        description: 'Wie sollen vorhandene Profile behandelt werden?',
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
              <span className="text-sm text-dark-text">Vorhandene Profile überschreiben</span>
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
                message: `${result.profilesImported} Profile importiert. ${result.errors.length} Fehler aufgetreten.`,
              });
              
              // Show errors in console
              console.warn('Import errors:', result.errors);
            } else {
              toast.success({
                title: 'Import erfolgreich',
                message: `${result.profilesImported} Profile wurden erfolgreich importiert.`,
              });
            }
            
            // Reload profiles
            await loadProfiles();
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
  }, [confirm, close, loadProfiles]);

  if (isLoading) {
    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-2xl font-bold text-dark-text tracking-tight">Profile</h2>
            <p className="text-sm text-dark-textMuted mt-1">
              Verwalten Sie Ihre Verarbeitungsprofile
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <SkeletonCard />
          <SkeletonCard />
        </div>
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
    <div className="space-y-8">
      {/* Confirmation Dialog */}
      <ConfirmDialog {...dialogProps} />
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-50 mb-1">Profile</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {profiles.length === 0 
              ? 'Erstellen Sie Ihr erstes Verarbeitungsprofil'
              : `${profiles.length} Profil${profiles.length === 1 ? '' : 'e'} konfiguriert`
            }
          </p>
        </div>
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
        <Card variant="default" padding="xl" className="border-dashed border-2 border-gray-300 dark:border-gray-700">
          <EmptyState
            icon={FileText}
            title="Keine Profile vorhanden"
            description="Erstellen Sie Ihr erstes Profil oder importieren Sie vorhandene Profile, um mit der automatisierten PDF-Verarbeitung zu beginnen."
            actions={[
              {
                label: 'Erstes Profil erstellen',
                onClick: handleCreateProfile,
                icon: Sparkles,
                variant: 'primary',
              },
              {
                label: 'Importieren',
                onClick: handleImport,
                icon: Upload,
                variant: 'secondary',
              },
            ]}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {profiles.map((profile) => {
            const isSelected = selectedProfile === profile.id;
            const hasAI = profile.config.aiProvider !== 'none';
            const features = [
              { enabled: profile.config.ocrEnabled, icon: Eye, label: 'OCR' },
              { enabled: profile.config.zugferdEnabled, icon: Receipt, label: 'ZUGFeRD' },
              { enabled: profile.config.xrechnungEnabled, icon: Globe, label: 'XRechnung' },
            ];
            const activeFeatures = features.filter(f => f.enabled);
            
            return (
              <Card
                key={profile.id}
                variant="default"
                padding="lg"
                clickable
                className={`
                  group relative transition-all duration-200
                  ${isSelected 
                    ? 'ring-2 ring-blue-600 dark:ring-blue-500 bg-blue-50 dark:bg-blue-950/20' 
                    : 'border border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 bg-white dark:bg-gray-900'
                  }
                `}
                onClick={() => handleSelectProfile(profile.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && handleSelectProfile(profile.id)}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {/* Icon */}
                    <div className={`
                      flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center
                      ${isSelected 
                        ? 'bg-blue-600 dark:bg-blue-500' 
                        : 'bg-gray-100 dark:bg-gray-800'
                      }
                    `}>
                      {hasAI ? (
                        <Zap className={`w-5 h-5 ${isSelected ? 'text-white' : 'text-gray-600 dark:text-gray-400'}`} />
                      ) : (
                        <FileText className={`w-5 h-5 ${isSelected ? 'text-white' : 'text-gray-600 dark:text-gray-400'}`} />
                      )}
                    </div>
                    
                    {/* Title and badges */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="text-base font-semibold text-gray-900 dark:text-gray-50 truncate">
                          {profile.name}
                        </h3>
                        {isSelected && (
                          <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge 
                          variant={hasAI ? 'info' : 'secondary'} 
                          size="sm"
                        >
                          {profile.config.aiProvider === 'openai' 
                            ? `OpenAI • ${profile.config.aiModel || 'GPT'}` 
                            : profile.config.aiProvider === 'ollama' 
                            ? `Ollama • ${profile.config.aiModel || 'Lokal'}` 
                            : 'Regelbasiert'}
                        </Badge>
                        {profile.config.inputFolders && profile.config.inputFolders.length > 1 && (
                          <Badge variant="secondary" size="sm">
                            {profile.config.inputFolders.length} Quellen
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {/* Action buttons */}
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Tooltip content="Bearbeiten" position="bottom">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEditProfile(profile);
                        }}
                        className="p-2 rounded-md text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                        aria-label={`Profil ${profile.name} bearbeiten`}
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                    </Tooltip>
                    <Tooltip content="Löschen" position="bottom">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteProfile(profile.id);
                        }}
                        className="p-2 rounded-md text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors"
                        aria-label={`Profil ${profile.name} löschen`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </Tooltip>
                  </div>
                </div>
                
                {/* Folder paths */}
                <div className="space-y-3 mb-4">
                  {/* Input folders */}
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-8 h-8 rounded-md bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                      <FolderInput className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                        Eingabe
                      </div>
                      {profile.config.inputFolders && profile.config.inputFolders.length > 0 ? (
                        <div className="space-y-1">
                          {profile.config.inputFolders.slice(0, 2).map((folder, i) => (
                            <p key={i} className="text-sm text-gray-900 dark:text-gray-100 truncate font-mono">
                              {folder}
                            </p>
                          ))}
                          {profile.config.inputFolders.length > 2 && (
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                              +{profile.config.inputFolders.length - 2} weitere
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-400 dark:text-gray-500 italic">Nicht konfiguriert</p>
                      )}
                    </div>
                  </div>
                  
                  {/* Output folder */}
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-8 h-8 rounded-md bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                      <FolderOutput className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                        Ausgabe
                      </div>
                      {profile.config.outputFolder ? (
                        <p className="text-sm text-gray-900 dark:text-gray-100 truncate font-mono">
                          {profile.config.outputFolder}
                          {profile.config.outputFolderPattern && (
                            <span className="text-blue-600 dark:text-blue-400">/{profile.config.outputFolderPattern}</span>
                          )}
                        </p>
                      ) : (
                        <p className="text-sm text-gray-400 dark:text-gray-500 italic">Nicht konfiguriert</p>
                      )}
                    </div>
                  </div>
                </div>
                
                {/* Footer */}
                <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-800">
                  <div className="flex items-center gap-2">
                    {activeFeatures.length > 0 ? (
                      activeFeatures.map((feature, i) => (
                        <Tooltip key={i} content={feature.label} position="top">
                          <div className="w-6 h-6 rounded-md bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                            <feature.icon className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                          </div>
                        </Tooltip>
                      ))
                    ) : (
                      <span className="text-xs text-gray-400 dark:text-gray-500">Keine Features</span>
                    )}
                    
                    {profile.config.outputFolderRules && profile.config.outputFolderRules.length > 0 && (
                      <Badge variant="warning" size="sm" className="ml-2">
                        {profile.config.outputFolderRules.length} Regeln
                      </Badge>
                    )}
                  </div>
                  
                  {isSelected && (
                    <div className="flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400">
                      <Check className="w-3.5 h-3.5" />
                      <span>Ausgewählt</span>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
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
    migrateConfig(profile.config || {
      inputFolders: [],
      outputFolder: '',
      outputFolderPattern: '',
      outputFolderRules: [],
      namingPattern: '{date}_{invoice}',
      aiProvider: 'none',
      aiModel: 'gpt-3.5-turbo',
      emailEnabled: false,
      ocrEnabled: false,
      zugferdEnabled: false,
    })
  );
  const [openAIModels, setOpenAIModels] = useState<string[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [showAdvancedOutput, setShowAdvancedOutput] = useState(
    !!(config.outputFolderPattern || (config.outputFolderRules && config.outputFolderRules.length > 0))
  );

  const handleAddInputFolder = async () => {
    const folder = await ipc.dialog.openDirectory();
    if (folder && !config.inputFolders.includes(folder)) {
      setConfig({ ...config, inputFolders: [...config.inputFolders, folder] });
    }
  };

  const handleRemoveInputFolder = (index: number) => {
    const newFolders = [...config.inputFolders];
    newFolders.splice(index, 1);
    setConfig({ ...config, inputFolders: newFolders });
  };

  const handleSelectOutputFolder = async () => {
    const folder = await ipc.dialog.openDirectory();
    if (folder) {
      setConfig({ ...config, outputFolder: folder });
    }
  };

  const handleAddRule = () => {
    const newRule: OutputFolderRule = {
      pattern: '{year}/{month}',
      condition: {
        field: 'vendor',
        operator: 'contains',
        value: '',
      },
      priority: (config.outputFolderRules?.length || 0),
    };
    setConfig({
      ...config,
      outputFolderRules: [...(config.outputFolderRules || []), newRule],
    });
  };

  const handleUpdateRule = (index: number, rule: OutputFolderRule) => {
    const newRules = [...(config.outputFolderRules || [])];
    newRules[index] = rule;
    setConfig({ ...config, outputFolderRules: newRules });
  };

  const handleRemoveRule = (index: number) => {
    const newRules = [...(config.outputFolderRules || [])];
    newRules.splice(index, 1);
    setConfig({ ...config, outputFolderRules: newRules });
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

  useEffect(() => {
    if (config.aiProvider === 'openai' && config.aiApiKey) {
      const timeoutId = setTimeout(() => {
        loadOpenAIModels(config.aiApiKey || '', config.openaiUrl);
      }, 500);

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
    <div className="space-y-8 animate-fadeIn">
      {/* Editor Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-dark-border/30">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-xl bg-gradient-to-br from-primary-600 to-primary-500 shadow-lg shadow-primary-500/25">
            <Edit className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-dark-text tracking-tight">
              {profile.id ? 'Profil bearbeiten' : 'Neues Profil'}
            </h2>
            <p className="text-sm text-dark-textMuted mt-0.5">
              Konfigurieren Sie den Workflow für dieses Profil
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="ghost" onClick={onCancel}>
            Abbrechen
          </Button>
          <Button variant="primary" onClick={handleSave} disabled={!name || config.inputFolders.length === 0 || !config.outputFolder} glow>
            Speichern
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        {/* Left Column: Basics & Folders */}
        <div className="xl:col-span-2 space-y-8">
          {/* Section: Basics */}
          <section className="space-y-6">
            <div className="flex items-center gap-2 mb-4">
              <Layout className="w-5 h-5 text-primary-400" />
              <h3 className="text-lg font-bold text-dark-text uppercase tracking-wider text-xs">Basis-Konfiguration</h3>
            </div>
            
            <Card variant="glass" padding="lg" className="bg-dark-surface/40">
              <Input
                label="Name des Profils"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="z.B. Rechnungen Marketing"
                required
                icon={FileText}
              />
            </Card>
          </section>

          {/* Section: Folders */}
          <section className="space-y-6">
            <div className="flex items-center gap-2 mb-4">
              <FolderInput className="w-5 h-5 text-primary-400" />
              <h3 className="text-lg font-bold text-dark-text uppercase tracking-wider text-xs">Ordner-Struktur</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Input Folders */}
              <Card variant="glass" padding="md" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-dark-text flex items-center gap-2">
                    <FolderInput className="w-4 h-4 text-primary-400" />
                    Eingabeordner
                  </h4>
                  <Badge variant="secondary" size="sm">{config.inputFolders.length}</Badge>
                </div>
                
                <div className="space-y-2">
                  {config.inputFolders.map((folder, index) => (
                    <div key={index} className="group relative flex items-center gap-2 p-2 rounded-lg bg-dark-bg/50 border border-dark-border/50 hover:border-primary-500/30 transition-colors">
                      <span className="text-xs text-dark-text truncate flex-1">{folder}</span>
                      <button
                        onClick={() => handleRemoveInputFolder(index)}
                        className="p-1 rounded-md text-dark-textMuted hover:text-error-400 hover:bg-error-500/10 opacity-0 group-hover:opacity-100 transition-all"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <Button
                    onClick={handleAddInputFolder}
                    variant="ghost"
                    icon={Plus}
                    size="sm"
                    fullWidth
                    className="border-dashed border border-dark-border hover:border-primary-500/50 hover:bg-primary-500/5"
                  >
                    Ordner hinzufügen
                  </Button>
                </div>
              </Card>

              {/* Output Folder */}
              <Card variant="glass" padding="md" className="space-y-4">
                <h4 className="text-sm font-semibold text-dark-text flex items-center gap-2">
                  <FolderOutput className="w-4 h-4 text-accent-400" />
                  Ausgabeordner
                </h4>
                
                <div className="space-y-4">
                  {config.outputFolder ? (
                    <div className="p-3 rounded-lg bg-dark-bg/50 border border-dark-border/50">
                      <p className="text-xs text-dark-text break-all">{config.outputFolder}</p>
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg bg-dark-bg/30 border border-dashed border-dark-border text-center">
                      <p className="text-xs text-dark-textMuted italic">Kein Ordner ausgewählt</p>
                    </div>
                  )}
                  <Button
                    onClick={handleSelectOutputFolder}
                    variant="secondary"
                    icon={FolderOutput}
                    size="sm"
                    fullWidth
                  >
                    Ordner wählen
                  </Button>
                </div>
              </Card>
            </div>

            {/* Dynamic Output Toggle */}
            <div className="border border-dark-border/30 rounded-none overflow-hidden bg-dark-surface/20">
              <button
                type="button"
                onClick={() => setShowAdvancedOutput(!showAdvancedOutput)}
                className="w-full flex items-center justify-between p-4 hover:bg-dark-surfaceHover/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${showAdvancedOutput ? 'bg-primary-500/20 text-primary-400' : 'bg-dark-surfaceHover text-dark-textMuted'}`}>
                    <Layers className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <span className="text-sm font-semibold text-dark-text block">Dynamische Zielordner</span>
                    <span className="text-xs text-dark-textMuted">Dateien basierend auf Inhalt in Unterordner sortieren</span>
                  </div>
                </div>
                <ChevronRight className={`w-5 h-5 text-dark-textMuted transition-transform duration-300 ${showAdvancedOutput ? 'rotate-90' : ''}`} />
              </button>
              
              {showAdvancedOutput && (
                <div className="p-6 space-y-6 border-t border-dark-border/30 bg-dark-bg/20 animate-fadeIn">
                  <Input
                    label="Standard-Unterordner"
                    value={config.outputFolderPattern || ''}
                    onChange={(e) => setConfig({ ...config, outputFolderPattern: e.target.value })}
                    placeholder="{year}/{month}"
                    helperText="Platzhalter wie {year}, {month}, {vendor} möglich"
                    icon={Layout}
                  />

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-semibold text-dark-text uppercase tracking-wider text-[10px]">Sortier-Regeln</label>
                      <Button variant="ghost" size="sm" icon={Plus} onClick={handleAddRule} className="h-7 text-xs">
                        Regel hinzufügen
                      </Button>
                    </div>

                    {config.outputFolderRules && config.outputFolderRules.length > 0 ? (
                      <div className="space-y-3">
                        {config.outputFolderRules.map((rule, index) => (
                          <RuleEditor
                            key={index}
                            rule={rule}
                            index={index}
                            onChange={(newRule) => handleUpdateRule(index, newRule)}
                            onRemove={() => handleRemoveRule(index)}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-6 border border-dashed border-dark-border/50 rounded-xl">
                        <p className="text-xs text-dark-textMuted">Keine Regeln definiert.</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Section: Naming */}
          <section className="space-y-6">
            <div className="flex items-center gap-2 mb-4">
              <Scan className="w-5 h-5 text-primary-400" />
              <h3 className="text-lg font-bold text-dark-text uppercase tracking-wider text-xs">Dateinamen-Logik</h3>
            </div>

            <Card variant="glass" padding="lg" className="space-y-6">
              <Input
                label="Dateinamen-Muster"
                value={config.namingPattern}
                onChange={(e) => setConfig({ ...config, namingPattern: e.target.value })}
                placeholder="{date}_{invoice}"
                icon={FileText}
              />
              
              <div className="p-4 rounded-xl bg-primary-500/5 border border-primary-500/10">
                <div className="flex items-center gap-2 mb-3 text-primary-300">
                  <Info className="w-4 h-4" />
                  <span className="text-xs font-bold uppercase tracking-wider">Verfügbare Platzhalter</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-3 gap-x-4">
                  {[
                    { key: '{date}', label: 'Datum' },
                    { key: '{year}', label: 'Jahr' },
                    { key: '{invoice}', label: 'Rechnungs-Nr' },
                    { key: '{vendor}', label: 'Lieferant' },
                    { key: '{amount}', label: 'Betrag' },
                    { key: '{month}', label: 'Monat' },
                    { key: '{day}', label: 'Tag' },
                    { key: '{vendorShort}', label: 'Lieferant (kurz)' },
                  ].map(p => (
                    <div key={p.key} className="flex flex-col">
                      <code className="text-[10px] text-primary-400 font-bold">{p.key}</code>
                      <span className="text-[10px] text-dark-textMuted">{p.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </section>
        </div>

        {/* Right Column: AI & Intelligence */}
        <div className="space-y-8">
          <section className="space-y-6">
            <div className="flex items-center gap-2 mb-4">
              <Cpu className="w-5 h-5 text-accent-400" />
              <h3 className="text-lg font-bold text-dark-text uppercase tracking-wider text-xs">KI & Intelligenz</h3>
            </div>

            <Card variant="gradient" padding="lg" className="space-y-6 border-accent-500/20">
              {/* AI Provider Selection */}
              <div>
                <label className="block text-sm font-semibold text-dark-text mb-3">KI-Provider</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'none', label: 'Keine', icon: X },
                    { id: 'openai', label: 'OpenAI', icon: Zap },
                    { id: 'ollama', label: 'Ollama', icon: Brain },
                  ].map(provider => (
                    <button
                      key={provider.id}
                      onClick={() => setConfig({ ...config, aiProvider: provider.id as any })}
                      className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all
                        ${config.aiProvider === provider.id 
                          ? 'bg-primary-500/20 border-primary-500 text-primary-300' 
                          : 'bg-dark-bg border-dark-border text-dark-textMuted hover:border-dark-borderLight'
                        }`}
                    >
                      <provider.icon className="w-5 h-5" />
                      <span className="text-xs font-bold">{provider.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* OpenAI Config */}
              {config.aiProvider === 'openai' && (
                <div className="space-y-4 pt-4 border-t border-dark-border/30 animate-fadeIn">
                  <Input
                    label="API Key"
                    type="password"
                    value={config.aiApiKey || ''}
                    onChange={(e) => setConfig({ ...config, aiApiKey: e.target.value })}
                    placeholder="sk-..."
                    icon={Zap}
                  />
                  <Input
                    label="Modell"
                    value={config.aiModel || 'gpt-3.5-turbo'}
                    onChange={(e) => setConfig({ ...config, aiModel: e.target.value })}
                    placeholder="gpt-4o"
                    icon={Cpu}
                  />
                </div>
              )}

              {/* Ollama Config */}
              {config.aiProvider === 'ollama' && (
                <div className="space-y-4 pt-4 border-t border-dark-border/30 animate-fadeIn">
                  <Input
                    label="Server URL"
                    value={config.ollamaUrl || 'http://localhost:11434'}
                    onChange={(e) => setConfig({ ...config, ollamaUrl: e.target.value })}
                    icon={Globe}
                  />
                  <Input
                    label="Modell"
                    value={config.aiModel || 'llama3'}
                    onChange={(e) => setConfig({ ...config, aiModel: e.target.value })}
                    icon={Cpu}
                  />
                </div>
              )}
            </Card>

            {/* Smart Features */}
            <div className="flex items-center gap-2 mt-8 mb-4">
              <Zap className="w-5 h-5 text-success-400" />
              <h3 className="text-lg font-bold text-dark-text uppercase tracking-wider text-xs">Smarte Features</h3>
            </div>

            <Card variant="glass" padding="lg" className="space-y-6">
              <Toggle
                label="OCR Texterkennung"
                description="Text aus gescannten PDFs extrahieren"
                checked={!!config.ocrEnabled}
                onChange={(checked) => setConfig({ ...config, ocrEnabled: checked })}
              />
              
              {config.ocrEnabled && (
                <div className="ml-2 pl-4 border-l-2 border-primary-500/30 space-y-3 animate-fadeIn">
                  <label className="text-[10px] font-bold text-dark-textMuted uppercase tracking-widest block mb-2">Sprachen</label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { code: 'deu', label: 'DE' },
                      { code: 'eng', label: 'EN' },
                      { code: 'fra', label: 'FR' },
                      { code: 'ita', label: 'IT' },
                    ].map(lang => (
                      <button
                        key={lang.code}
                        onClick={() => {
                          const current = config.ocrLanguages || ['deu'];
                          const updated = current.includes(lang.code)
                            ? current.filter(l => l !== lang.code)
                            : [...current, lang.code];
                          setConfig({ ...config, ocrLanguages: updated.length > 0 ? updated : ['deu'] });
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border
                          ${(config.ocrLanguages || ['deu']).includes(lang.code)
                            ? 'bg-primary-500/20 border-primary-500 text-primary-300'
                            : 'bg-dark-bg border-dark-border text-dark-textMuted hover:border-dark-borderLight'
                          }`}
                      >
                        {lang.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="h-px bg-dark-border/30" />

              <Toggle
                label="ZUGFeRD Extraktion"
                description="Strukturierte XML-Daten automatisch auslesen"
                checked={!!config.zugferdEnabled}
                onChange={(checked) => setConfig({ ...config, zugferdEnabled: checked })}
              />

              <Toggle
                label="XRechnung Support"
                description="Unterstützung für E-Rechnungsformate"
                checked={!!config.xrechnungEnabled}
                onChange={(checked) => setConfig({ ...config, xrechnungEnabled: checked })}
              />
            </Card>
          </section>
        </div>
      </div>
    </div>
  );
}

interface RuleEditorProps {
  rule: OutputFolderRule;
  index: number;
  onChange: (rule: OutputFolderRule) => void;
  onRemove: () => void;
}

function RuleEditor({ rule, index, onChange, onRemove }: RuleEditorProps) {
  const fields = [
    { value: 'vendor', label: 'Lieferant' },
    { value: 'amount', label: 'Betrag' },
    { value: 'invoiceNumber', label: 'Rechnungsnummer' },
    { value: 'date', label: 'Datum' },
    { value: 'text', label: 'Text (gesamt)' },
  ];

  const operators = [
    { value: 'equals', label: 'ist gleich' },
    { value: 'contains', label: 'enthält' },
    { value: 'startsWith', label: 'beginnt mit' },
    { value: 'greaterThan', label: 'größer als' },
    { value: 'matches', label: 'Regex' },
  ];

  const updateCondition = (field: keyof OutputFolderCondition, value: string | number) => {
    onChange({
      ...rule,
      condition: {
        ...rule.condition!,
        [field]: value,
      },
    });
  };

  return (
    <div className="relative p-4 rounded-xl bg-dark-bg/60 border border-dark-border/50 group/rule transition-all hover:border-primary-500/30">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-full bg-dark-surfaceHover flex items-center justify-center text-[10px] font-bold text-primary-400 border border-dark-border">
            {index + 1}
          </div>
          <span className="text-xs font-bold text-dark-textMuted uppercase tracking-wider">Regel</span>
        </div>
        <button
          onClick={onRemove}
          className="p-1.5 rounded-lg text-dark-textMuted hover:text-error-400 hover:bg-error-500/10 transition-all opacity-0 group-hover/rule:opacity-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <select
          value={rule.condition?.field || 'vendor'}
          onChange={(e) => updateCondition('field', e.target.value)}
          className="px-3 py-2 bg-dark-surface border border-dark-border rounded-lg text-xs text-dark-text focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-all"
        >
          {fields.map(f => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </select>

        <select
          value={rule.condition?.operator || 'contains'}
          onChange={(e) => updateCondition('operator', e.target.value)}
          className="px-3 py-2 bg-dark-surface border border-dark-border rounded-lg text-xs text-dark-text focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-all"
        >
          {operators.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>

        <input
          type="text"
          value={rule.condition?.value || ''}
          onChange={(e) => updateCondition('value', e.target.value)}
          placeholder="Wert..."
          className="px-3 py-2 bg-dark-surface border border-dark-border rounded-lg text-xs text-dark-text focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-all placeholder:text-dark-textSubtle"
        />
      </div>

      <div className="mt-4 flex items-center gap-3">
        <ChevronRight className="w-4 h-4 text-primary-500" />
        <div className="flex-1">
          <input
            type="text"
            value={rule.pattern}
            onChange={(e) => onChange({ ...rule, pattern: e.target.value })}
            placeholder="Zielordner-Muster (z.B. Marketing/{year})"
            className="w-full px-3 py-2 bg-dark-surface border border-dark-border rounded-lg text-xs text-dark-text focus:outline-none focus:ring-2 focus:ring-accent-500/50 transition-all"
          />
        </div>
      </div>
    </div>
  );
}
