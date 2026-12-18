import React, { useState } from 'react';
import { CheckCircle2, ExternalLink, KeyRound, ShieldCheck, X } from 'lucide-react';
import { loadStoredConfig, saveServerConfig, saveStoredConfig } from '../lib/api';
import { HealthStatus } from '../types';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  health: HealthStatus | null;
  onSaved: () => void;
}

const GEMINI_MODELS = [
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Recommended — fast & accurate tool calling)' },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (High capability reasoning)' },
  { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Ultra-fast)' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose, health, onSaved }) => {
  const initial = loadStoredConfig();
  const [railkitApiKey, setRailkitApiKey] = useState(initial.railkitApiKey);
  const [geminiApiKey, setGeminiApiKey] = useState(initial.geminiApiKey);
  const [model, setModel] = useState(initial.model || health?.model || 'gemini-3.8-flash');
  const [persistToEnv, setPersistToEnv] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      saveStoredConfig({ railkitApiKey, geminiApiKey, model });
      await saveServerConfig({
        railkitApiKey: railkitApiKey || undefined,
        geminiApiKey: geminiApiKey || undefined,
        model,
        persistToEnv,
      });
      setFeedback('Configuration updated.');
      onSaved();
      setTimeout(() => {
        onClose();
      }, 500);
    } catch {
      setFeedback('Could not update server configuration.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-amber-400">
              <KeyRound className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">API Keys & Model Settings</h2>
              <p className="text-xs text-slate-500">Connect RailKit live railway data and Gemini AI</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 p-6">
          <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-slate-50 p-3 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  health?.railkitConfigured ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
              <span className="font-medium text-slate-700">
                RailKit: {health?.railkitConfigured ? 'Connected' : 'Not set'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  health?.geminiConfigured ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
              <span className="font-medium text-slate-700">
                Gemini AI: {health?.geminiConfigured ? 'Connected' : 'Not set'}
              </span>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">RailKit API Key</label>
              <a
                href="https://railkit.in/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#C84B31] hover:underline"
              >
                Get key at railkit.in
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <input
              type="password"
              value={railkitApiKey}
              onChange={(e) => setRailkitApiKey(e.target.value)}
              placeholder={
                health?.envSource?.railkitFromEnv
                  ? 'Configured via .env (enter here to override)'
                  : 'rk_live_...'
              }
              className="font-mono-code w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#0F2942]/15"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">Google Gemini API Key</label>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#C84B31] hover:underline"
              >
                Get key at AI Studio
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <input
              type="password"
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
              placeholder={
                health?.envSource?.geminiFromEnv
                  ? 'Configured via .env (enter here to override)'
                  : 'AIza...'
              }
              className="font-mono-code w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#0F2942]/15"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Gemini Model</label>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#0F2942]/15"
            >
              {GEMINI_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <input
              type="checkbox"
              checked={persistToEnv}
              onChange={(e) => setPersistToEnv(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0F2942] focus:ring-[#0F2942]"
            />
            <span className="text-xs text-slate-600">
              <strong className="font-semibold text-slate-800">Save to local .env file</strong> so your keys remain
              ready across server restarts.
            </span>
          </label>

          {feedback && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              {feedback}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
              Keys stay on your local server
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#173a5c] disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Configuration'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
