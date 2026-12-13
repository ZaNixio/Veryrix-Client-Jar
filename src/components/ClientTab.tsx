import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  Download,
  Keyboard,
  Layers,
  LayoutGrid,
  Package,
  Palette,
  Search,
  Terminal,
  Upload,
} from 'lucide-react';
import type {
  ClientModule,
  ClientProfile,
  ClientTheme,
  HudWidgetConfig,
} from '../types/client';
import { ModuleCard } from './ModuleCard';

interface ClientTabProps {
  modules: ClientModule[];
  profiles: ClientProfile[];
  activeProfileId: string;
  theme: ClientTheme;
  hudWidgets: HudWidgetConfig[];
  commandLog: string[];
  screenTier: string;
  viewportSize: { width: number; height: number };
  onToggleModule: (id: string) => void;
  onUpdateSetting: (moduleId: string, settingKey: string, value: number | string | boolean) => void;
  onUpdateKeybind: (moduleId: string, key: string) => void;
  onApplyProfile: (profileId: string) => void;
  onSaveProfile: (name: string) => void;
  onUpdateTheme: (patch: Partial<ClientTheme>) => void;
  onToggleHudWidget: (id: string) => void;
  onEnterHudEditor: () => void;
  onRunCommand: (cmd: string) => void;
  onExportFullBackup: () => void;
  onExportJar: () => void;
  onImportFullBackup: (json: string) => void;
}

const THEME_PRESETS = [
  { name: 'Veiryx Cyan / Purple', primary: '#22d3ee', secondary: '#a855f7' },
  { name: 'ZaNixio Frost / Indigo', primary: '#38bdf8', secondary: '#818cf8' },
  { name: 'Emerald / Teal', primary: '#34d399', secondary: '#06b6d4' },
  { name: 'Crimson / Violet', primary: '#fb7185', secondary: '#c084fc' },
];

export const ClientTab: React.FC<ClientTabProps> = ({
  modules,
  profiles,
  activeProfileId,
  theme,
  hudWidgets,
  commandLog,
  screenTier,
  viewportSize,
  onToggleModule,
  onUpdateSetting,
  onUpdateKeybind,
  onApplyProfile,
  onSaveProfile,
  onUpdateTheme,
  onToggleHudWidget,
  onEnterHudEditor,
  onRunCommand,
  onExportFullBackup,
  onExportJar,
  onImportFullBackup,
}) => {
  const [moduleSearch, setModuleSearch] = useState('');
  const [newProfileName, setNewProfileName] = useState('');
  const [cmdInput, setCmdInput] = useState('');
  const backupInputRef = useRef<HTMLInputElement>(null);

  const searchedModules = useMemo(() => {
    const q = moduleSearch.trim().toLowerCase();
    if (!q) return modules;
    return modules.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.keybind.toLowerCase().includes(q),
    );
  }, [modules, moduleSearch]);

  const boundModules = useMemo(
    () => modules.filter((m) => m.keybind !== 'NONE'),
    [modules],
  );

  const handleCmdSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmdInput.trim()) return;
    onRunCommand(cmdInput);
    setCmdInput('');
  };

  const handleBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => onImportFullBackup(String(reader.result ?? ''));
    reader.readAsText(f);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      {/* Top Row: Theme & Watermark Editor, HUD Editor, Profiles & Backups */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Theme, Animation & Watermark Editor */}
        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5" />
              Theme, Animation &amp; Watermark
            </span>
            <span className="text-[10.5px] font-mono text-slate-400">
              {screenTier} ({viewportSize.width}×{viewportSize.height})
            </span>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] text-slate-400" htmlFor="watermark-input">
              Watermark Branding (Veiryx / ZaNixio / Custom)
            </label>
            <div className="flex gap-1.5">
              <input
                id="watermark-input"
                type="text"
                value={theme.watermarkText}
                onChange={(e) => onUpdateTheme({ watermarkText: e.target.value })}
                className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                onClick={() =>
                  onUpdateTheme({
                    watermarkText: theme.watermarkText.includes('ZANIXIO') ? 'VEIRYX CLIENT' : 'ZANIXIO CLIENT',
                  })
                }
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-cyan-200 shrink-0 cursor-pointer"
              >
                Swap Brand
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {THEME_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => onUpdateTheme({ primary: preset.primary, secondary: preset.secondary })}
                className="flex items-center gap-2 px-2 py-1.5 rounded bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-[11px] text-slate-200 cursor-pointer"
              >
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ background: `linear-gradient(135deg, ${preset.primary}, ${preset.secondary})` }}
                />
                <span className="truncate">{preset.name}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={theme.animationsEnabled}
                onChange={(e) => onUpdateTheme({ animationsEnabled: e.target.checked })}
                className="accent-cyan-400"
              />
              GUI Animations
            </label>
            <select
              aria-label="Notification style"
              value={theme.notificationStyle}
              onChange={(e) =>
                onUpdateTheme({ notificationStyle: e.target.value as ClientTheme['notificationStyle'] })
              }
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200"
            >
              <option value="slide">Toast: Slide</option>
              <option value="compact">Toast: Compact</option>
              <option value="minimal">Toast: Minimal</option>
            </select>
          </div>
        </div>

        {/* HUD Editor & Widget Toggles */}
        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <LayoutGrid className="w-3.5 h-3.5" />
              HUD Editor &amp; Array List
            </span>
            <button
              type="button"
              onClick={onEnterHudEditor}
              className="px-2.5 py-1 rounded-lg bg-cyan-950/70 hover:bg-cyan-900/70 border border-cyan-400/60 text-xs font-medium text-cyan-100 cursor-pointer"
            >
              Open HUD Editor
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {hudWidgets.map((w) => (
              <label
                key={w.id}
                className="flex items-center justify-between bg-[#141D2B] border border-slate-800 rounded px-2.5 py-1.5 text-[11px] text-slate-200 cursor-pointer"
              >
                <span className="truncate">{w.label}</span>
                <input
                  type="checkbox"
                  checked={w.visible}
                  onChange={() => onToggleHudWidget(w.id)}
                  className="accent-cyan-400 ml-2"
                />
              </label>
            ))}
          </div>
          <div className="text-[11px] text-slate-400">
            MC 26.2 · Java 25 Local Config · Session Memory active across restarts.
          </div>
        </div>

        {/* Module Profiles & Database Backup */}
        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              Profiles &amp; Config Backup
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onExportJar}
                className="px-2 py-1 rounded bg-cyan-950/70 hover:bg-cyan-900/70 border border-cyan-400/50 text-[11px] text-cyan-100 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Package className="w-3 h-3" />
                Mod .ZIP
              </button>
              <button
                type="button"
                onClick={onExportFullBackup}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                JSON
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 flex items-center gap-1 cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                Restore
              </button>
              <input
                ref={backupInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleBackupFile}
                className="hidden"
              />
            </div>
          </div>

          <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
            {profiles.map((prof) => (
              <button
                key={prof.id}
                type="button"
                onClick={() => onApplyProfile(prof.id)}
                className={`w-full text-left rounded-lg border px-2.5 py-1.5 flex items-center justify-between text-xs cursor-pointer ${
                  activeProfileId === prof.id
                    ? 'bg-purple-950/50 border-purple-400/60 text-white'
                    : 'bg-[#141D2B] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <span className="font-medium truncate">{prof.name}</span>
                <span className="text-[10.5px] font-mono text-slate-400 shrink-0">
                  {prof.enabledModuleIds.length} mods
                </span>
              </button>
            ))}
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              placeholder="Save current as profile..."
              aria-label="New profile name"
              className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-white"
            />
            <button
              type="button"
              onClick={() => {
                if (!newProfileName.trim()) return;
                onSaveProfile(newProfileName.trim());
                setNewProfileName('');
              }}
              className="px-2.5 py-1 rounded bg-purple-950/70 border border-purple-400/50 text-xs text-purple-100 cursor-pointer flex items-center gap-1"
            >
              <Archive className="w-3 h-3" />
              Save
            </button>
          </div>
        </div>
      </div>

      {/* Middle Row: Command System Console + Active Keybinds */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl bg-[#0F1621]/90 border border-slate-800 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5" />
              Command System Console
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              Try: .help · .toggle Speed · .bind Fly G · .finder nearest · .watermark ZaNixio Client
            </span>
          </div>

          <div className="rounded-lg bg-[#090D14] border border-slate-800 p-2.5 h-28 overflow-y-auto font-mono text-[11px] space-y-1 text-slate-300">
            {commandLog.map((line, i) => (
              <div key={i} className={line.startsWith('>') ? 'text-cyan-300' : 'text-slate-300'}>
                {line}
              </div>
            ))}
          </div>

          <form onSubmit={handleCmdSubmit} className="flex gap-2">
            <input
              type="text"
              value={cmdInput}
              onChange={(e) => setCmdInput(e.target.value)}
              placeholder="Enter client command (e.g. .toggle Killaura)..."
              aria-label="Client command input"
              className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono text-cyan-100 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-cyan-950/70 hover:bg-cyan-900/70 border border-cyan-400/50 text-xs font-medium text-cyan-100 cursor-pointer"
            >
              Execute
            </button>
          </form>
        </div>

        {/* Keybind Manager */}
        <div className="rounded-xl bg-[#0F1621]/90 border border-slate-800 p-3.5 space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
            <Keyboard className="w-3.5 h-3.5" />
            Active Keybinds ({boundModules.length})
          </div>
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
            {boundModules.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between bg-[#141D2B] border border-slate-800 rounded px-2.5 py-1.5 text-xs"
              >
                <span className="text-slate-200">{m.name}</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-cyan-300 text-[11px]">[{m.keybind}]</span>
                  <button
                    type="button"
                    onClick={() => onUpdateKeybind(m.id, 'NONE')}
                    className="text-[11px] text-slate-500 hover:text-rose-300 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Global Module Search across all categories */}
      <div className="rounded-xl bg-[#0F1621]/90 border border-slate-800 p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
            Global Module Search ({searchedModules.length} of {modules.length})
          </span>
          <div className="relative min-w-[240px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={moduleSearch}
              onChange={(e) => setModuleSearch(e.target.value)}
              placeholder="Search any module, category, or keybind..."
              aria-label="Search all client modules"
              className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
          {searchedModules.map((mod) => (
            <ModuleCard
              key={mod.id}
              module={mod}
              allModules={modules}
              primaryColor={theme.primary}
              animationsEnabled={theme.animationsEnabled}
              onToggle={onToggleModule}
              onUpdateSetting={onUpdateSetting}
              onUpdateKeybind={onUpdateKeybind}
              compact
            />
          ))}
        </div>
      </div>
    </div>
  );
};
