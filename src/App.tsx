import { useState } from 'react';
import ProfileManager from './components/ProfileManager';
import SettingsPanel from './components/SettingsPanel';
import LogViewer from './components/LogViewer';
import UpdateNotification from './components/UpdateNotification';

function App() {
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'profiles' | 'settings' | 'logs'>('profiles');

  return (
    <div className="min-h-screen bg-dark-bg text-dark-text">
      <div className="container mx-auto p-8 max-w-7xl">
        <header className="mb-8">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-4xl font-bold mb-2">PaperFlow</h1>
              <p className="text-dark-textMuted">
                Automatisierte PDF-Verarbeitung mit KI-gestützter Benennung
              </p>
            </div>
            <UpdateNotification />
          </div>
        </header>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b border-dark-border">
          <button
            onClick={() => setActiveTab('profiles')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeTab === 'profiles'
                ? 'text-blue-400 border-b-2 border-blue-400'
                : 'text-dark-textMuted hover:text-dark-text'
            }`}
          >
            Profile
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeTab === 'settings'
                ? 'text-blue-400 border-b-2 border-blue-400'
                : 'text-dark-textMuted hover:text-dark-text'
            }`}
          >
            Einstellungen
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeTab === 'logs'
                ? 'text-blue-400 border-b-2 border-blue-400'
                : 'text-dark-textMuted hover:text-dark-text'
            }`}
          >
            Logs
          </button>
        </div>

        {/* Tab Content */}
        <div>
          {activeTab === 'profiles' && (
            <ProfileManager onProfileSelect={setSelectedProfileId} />
          )}
          {activeTab === 'settings' && (
            <SettingsPanel
              selectedProfileId={selectedProfileId}
              onProfileUpdated={() => {
                // Reload profiles if needed
              }}
            />
          )}
          {activeTab === 'logs' && <LogViewer />}
        </div>
      </div>
    </div>
  );
}

export default App;
