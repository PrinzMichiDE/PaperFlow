import { useState } from 'react';
import { FileText, Layers, Settings, ScrollText, Sparkles } from 'lucide-react';
import { Badge } from '@fluentui/react-components';
import ProfileManager from './components/ProfileManager';
import SettingsPanel from './components/SettingsPanel';
import LogViewer from './components/LogViewer';
import AdBanner from './components/AdBanner';
import ToastContainer from './components/ui/ToastContainer';
import ErrorBoundary from './components/ErrorBoundary';
import { Tabs, TabsList, TabsTrigger, TabsContent } from './components/ui/Tabs';

function App() {
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [profileReloadKey, setProfileReloadKey] = useState(0);

  return (
    <div className="min-h-screen bg-white dark:bg-gray-950">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Skip to main content for screen readers */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-blue-600 focus:text-white focus:rounded-lg"
        >
          Zum Hauptinhalt springen
        </a>

        {/* Header - Clean and professional */}
        <header className="mb-8 pb-6 border-b border-gray-200 dark:border-gray-800" role="banner">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {/* Logo */}
              <div className="flex items-center justify-center w-12 h-12 bg-blue-600 dark:bg-blue-500 rounded-lg">
                <FileText className="w-6 h-6 text-white" strokeWidth={2} />
              </div>
              
              {/* Title */}
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-50">
                    Paper<span className="text-blue-600 dark:text-blue-400">Flow</span>
                  </h1>
                  <Badge appearance="filled" color="brand" size="small">
                    <Sparkles className="w-3 h-3 mr-1" />
                    KI-Powered
                  </Badge>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5">
                  Intelligente PDF-Verarbeitung mit automatischer Benennung
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main id="main-content" role="main">
          {/* Tabs */}
          <Tabs defaultValue="profiles" className="w-full">
            <div className="mb-6">
              <TabsList>
                <TabsTrigger value="profiles" icon={<Layers className="w-4 h-4" />}>
                  Profile
                </TabsTrigger>
                <TabsTrigger value="settings" icon={<Settings className="w-4 h-4" />}>
                  Einstellungen
                </TabsTrigger>
                <TabsTrigger value="logs" icon={<ScrollText className="w-4 h-4" />}>
                  Logs
                </TabsTrigger>
              </TabsList>
            </div>

            {/* Tab Content */}
            <TabsContent value="profiles">
              <ErrorBoundary>
                <ProfileManager key={profileReloadKey} onProfileSelect={setSelectedProfileId} />
              </ErrorBoundary>
            </TabsContent>
            <TabsContent value="settings">
              <ErrorBoundary>
                <SettingsPanel
                  selectedProfileId={selectedProfileId}
                  onProfileUpdated={() => {
                    // Reload profiles by updating key
                    setProfileReloadKey(prev => prev + 1);
                  }}
                />
              </ErrorBoundary>
            </TabsContent>
            <TabsContent value="logs">
              <ErrorBoundary>
                <LogViewer />
              </ErrorBoundary>
            </TabsContent>
          </Tabs>
        </main>
      </div>
      
      <AdBanner />
      <ToastContainer />
    </div>
  );
}

export default App;
