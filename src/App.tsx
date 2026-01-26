import { useState } from 'react';
import { FileText } from 'lucide-react';
import ProfileManager from './components/ProfileManager';
import SettingsPanel from './components/SettingsPanel';
import LogViewer from './components/LogViewer';
import AdBanner from './components/AdBanner';
import { Tabs, TabsList, TabsTrigger, TabsContent } from './components/ui/Tabs';
import Icon from './components/ui/Icon';

function App() {
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-dark-bg text-dark-text pb-20 sm:pb-24">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl">
        {/* Skip to main content for screen readers */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary-600 focus:text-white focus:rounded-md"
        >
          Zum Hauptinhalt springen
        </a>

        {/* Header */}
        <header className="mb-8 animate-slideInDown" role="banner">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-primary-600/20 rounded-lg" aria-hidden="true">
              <Icon icon={FileText} size="lg" className="text-primary-400" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-dark-text">
              Datei Butler
            </h1>
          </div>
          <p className="text-base sm:text-lg text-dark-textMuted ml-0 sm:ml-12">
            Automatisierte PDF-Verarbeitung mit KI-gestützter Benennung
          </p>
        </header>

        {/* Main Content */}
        <main id="main-content" role="main">
          {/* Tabs */}
          <Tabs defaultValue="profiles" className="w-full">
            <TabsList className="mb-6">
              <TabsTrigger value="profiles">Profile</TabsTrigger>
              <TabsTrigger value="settings">Einstellungen</TabsTrigger>
              <TabsTrigger value="logs">Logs</TabsTrigger>
            </TabsList>

            {/* Tab Content */}
            <TabsContent value="profiles" className="animate-fadeIn">
              <ProfileManager onProfileSelect={setSelectedProfileId} />
            </TabsContent>
            <TabsContent value="settings" className="animate-fadeIn">
              <SettingsPanel
                selectedProfileId={selectedProfileId}
                onProfileUpdated={() => {
                  // Reload profiles if needed
                }}
              />
            </TabsContent>
            <TabsContent value="logs" className="animate-fadeIn">
              <LogViewer />
            </TabsContent>
          </Tabs>
        </main>
      </div>
      <AdBanner />
    </div>
  );
}

export default App;
