import { ProfileManager } from "./components/ProfileManager";
import { SettingsPanel } from "./components/SettingsPanel";
import { LogViewer } from "./components/LogViewer";

function App() {
  return (
    <div className="min-h-screen bg-dark-900">
      <div className="container mx-auto px-4 py-4 sm:py-6 lg:py-8 max-w-7xl">
        <header className="mb-6 sm:mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-white">
            DATEI-BUTLER
          </h1>
          <p className="text-gray-400 mt-2 text-sm sm:text-base">
            Automatisierte PDF-Verarbeitung mit KI
          </p>
        </header>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6">
          <SettingsPanel />
          <LogViewer />
        </div>

        <ProfileManager />
      </div>
    </div>
  );
}

export default App;
