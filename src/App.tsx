import { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  Compass,
  Navigation,
  Search,
  Settings,
  Ticket,
  TrainFront,
} from 'lucide-react';
import { fetchHealth } from './lib/api';
import { HealthStatus, TabId } from './types';
import { ChatConcierge } from './components/ChatConcierge';
import { TrainSearchPanel } from './components/TrainSearchPanel';
import { PnrWaitlistPanel } from './components/PnrWaitlistPanel';
import { LiveStatusPanel } from './components/LiveStatusPanel';
import { SettingsModal } from './components/SettingsModal';

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('chat');
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [externalPrompt, setExternalPrompt] = useState<{ text: string; key: number } | null>(null);

  const refreshHealth = useCallback(async () => {
    try {
      const h = await fetchHealth();
      setHealth(h);
    } catch {
      setHealth(null);
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  const handleAskAiCompare = (prompt: string) => {
    setExternalPrompt({ text: prompt, key: Date.now() });
    setActiveTab('chat');
  };

  const tabs: Array<{ id: TabId; label: string; icon: typeof Bot }> = [
    { id: 'chat', label: 'AI Concierge', icon: Bot },
    { id: 'search', label: 'Trains & Seats', icon: Search },
    { id: 'pnr', label: 'PNR & Waitlist', icon: Ticket },
    { id: 'live', label: 'Live Status', icon: Navigation },
  ];

  const allReady = Boolean(health?.railkitConfigured && health?.geminiConfigured);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400 shadow-xs">
              <TrainFront className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                  RailGuide AI
                </h1>
                <span className="hidden rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-900 sm:inline-block">
                  Indian Railways
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Route analysis, live seat availability & waitlist advisor • Powered by{' '}
                <a
                  href="https://railkit.in/"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-[#C84B31] hover:underline"
                >
                  RailKit
                </a>
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="order-3 flex w-full items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 sm:order-2 sm:w-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition sm:flex-initial ${
                    active
                      ? 'bg-white text-[#0F2942] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#C84B31]' : ''}`} />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Status & Settings Button */}
          <div className="order-2 flex items-center gap-2 sm:order-3">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                allReady
                  ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  allReady ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{allReady ? 'Settings' : 'Setup Keys'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === 'chat' && (
          <ChatConcierge
            health={health}
            onOpenSettings={() => setSettingsOpen(true)}
            externalPrompt={externalPrompt}
          />
        )}
        {activeTab === 'search' && <TrainSearchPanel onAskAiCompare={handleAskAiCompare} />}
        {activeTab === 'pnr' && <PnrWaitlistPanel />}
        {activeTab === 'live' && <LiveStatusPanel />}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 text-center text-[11px] text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <div className="flex items-center gap-1.5">
            <Compass className="h-3.5 w-3.5 text-[#C84B31]" />
            <span>
              RailGuide AI is an informational travel assistant and is not affiliated with IRCTC or Indian
              Railways.
            </span>
          </div>
          <span>Always verify final availability & book tickets through official IRCTC channels.</span>
        </div>
      </footer>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        health={health}
        onSaved={() => void refreshHealth()}
      />
    </div>
  );
}

export default App;
