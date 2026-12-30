import React, { useState } from "react";
import { Download, RotateCcw, Trash2 } from "lucide-react";
import { LANGUAGES, type AppState, type UserProfile } from "../types";
import { ConfirmDialog } from "./ui/Primitives";

interface ProfileViewProps {
  state: AppState;
  geminiConfigured: boolean | null;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onExportData: () => void;
  onResetSampleData: () => void;
  onDeleteAllData: () => void;
  onNotify: (msg: string, tone?: "info" | "error" | "success") => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  state,
  geminiConfigured,
  onUpdateProfile,
  onExportData,
  onResetSampleData,
  onDeleteAllData,
  onNotify,
}) => {
  const [name, setName] = useState(state.profile.displayName);
  const [language, setLanguage] = useState(state.profile.preferredLanguage);
  const [dailyCap, setDailyCap] = useState(state.profile.dailyAvailableMinutes);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  React.useEffect(() => {
    setName(state.profile.displayName);
    setLanguage(state.profile.preferredLanguage);
    setDailyCap(state.profile.dailyAvailableMinutes);
  }, [state.profile.displayName, state.profile.preferredLanguage, state.profile.dailyAvailableMinutes]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    onUpdateProfile({
      displayName: name.trim().slice(0, 60),
      preferredLanguage: language,
      dailyAvailableMinutes: Math.max(15, Math.min(600, Number(dailyCap) || 120)),
    });
    onNotify("Saved.", "success");
  }

  return (
    <div className="space-y-5 max-w-2xl animate-view-in">
      <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white pt-1">
        Profile
      </h1>

      {/* Compact Settings Card */}
      <form
        onSubmit={handleSave}
        className="glass-card rounded-3xl p-5 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="block space-y-1.5">
            <span className="text-xs text-zinc-400">Name</span>
            <input
              type="text"
              maxLength={60}
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3.5 py-2.5 text-sm text-white"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs text-zinc-400">Language</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3.5 py-2.5 text-sm text-white"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block space-y-1.5 max-w-[180px]">
          <span className="text-xs text-zinc-400">Daily goal (min)</span>
          <input
            type="number"
            min={15}
            max={600}
            step={15}
            value={dailyCap}
            onChange={(e) => setDailyCap(Number(e.target.value) || 120)}
            className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3.5 py-2.5 text-sm font-mono tabular-nums text-white"
          />
        </label>

        <button
          type="submit"
          className="btn-royal h-11 px-6 text-sm"
        >
          Save
        </button>
      </form>

      {/* Grouped Status & Privacy Card — clean hairline dividers like reference */}
      <section className="glass-card rounded-3xl px-5 sm:px-6 divide-y divide-white/[0.08]">
        <div className="py-4 flex items-center justify-between gap-4">
          <span className="text-sm font-medium text-white">Storage</span>
          <span className="text-xs text-zinc-400">Local browser only</span>
        </div>

        <div className="py-4 flex items-center justify-between gap-4">
          <span className="text-sm font-medium text-white">AI service</span>
          <span
            className={`text-xs font-medium ${
              geminiConfigured === true
                ? "text-emerald-300"
                : geminiConfigured === false
                ? "text-amber-300"
                : "text-zinc-400"
            }`}
          >
            {geminiConfigured === true
              ? "Ready"
              : geminiConfigured === false
              ? "Not configured"
              : "Checking..."}
          </span>
        </div>

        <label className="py-4 flex items-center justify-between gap-4 cursor-pointer select-none">
          <span className="text-sm font-medium text-white">Save tutor history</span>
          <input
            type="checkbox"
            checked={state.profile.tutorHistoryConsent}
            onChange={(e) => {
              onUpdateProfile({ tutorHistoryConsent: e.target.checked });
              onNotify(e.target.checked ? "History enabled." : "Session-only mode.", "info");
            }}
            className="w-4 h-4 rounded accent-blue-500"
          />
        </label>

        <button
          type="button"
          onClick={onExportData}
          className="w-full py-4 flex items-center justify-between gap-4 text-left hover:opacity-80 transition-opacity"
        >
          <span className="text-sm font-medium text-white">Export backup</span>
          <Download className="w-4 h-4 text-blue-300 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="w-full py-4 flex items-center justify-between gap-4 text-left hover:opacity-80 transition-opacity"
        >
          <span className="text-sm font-medium text-white">Restore samples</span>
          <RotateCcw className="w-4 h-4 text-zinc-300 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => setConfirmClear(true)}
          className="w-full py-4 flex items-center justify-between gap-4 text-left hover:opacity-80 transition-opacity"
        >
          <span className="text-sm font-medium text-rose-300">Delete all data</span>
          <Trash2 className="w-4 h-4 text-rose-300 shrink-0" />
        </button>
      </section>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Restore sample data?"
        description="Replaces current local items with sample subjects and tasks."
        confirmLabel="Restore"
        onConfirm={() => {
          onResetSampleData();
          onNotify("Samples restored.", "info");
        }}
      />

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Delete all local data?"
        description="Permanently clears everything saved in this browser."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          onDeleteAllData();
          onNotify("All local data deleted.", "info");
        }}
      />
    </div>
  );
};
