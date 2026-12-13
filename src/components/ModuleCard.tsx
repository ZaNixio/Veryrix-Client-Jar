import React, { useState } from 'react';
import { ChevronDown, Keyboard, Link2 } from 'lucide-react';
import type { ClientModule, ModuleSetting } from '../types/client';

interface ModuleCardProps {
  module: ClientModule;
  allModules: ClientModule[];
  primaryColor: string;
  animationsEnabled: boolean;
  onToggle: (id: string) => void;
  onUpdateSetting: (moduleId: string, settingKey: string, value: number | string | boolean) => void;
  onUpdateKeybind: (moduleId: string, key: string) => void;
  compact?: boolean;
}

export const ModuleCard: React.FC<ModuleCardProps> = ({
  module,
  allModules,
  primaryColor,
  animationsEnabled,
  onToggle,
  onUpdateSetting,
  onUpdateKeybind,
  compact = false,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [capturingKey, setCapturingKey] = useState(false);

  const summarySettings = module.settings.filter((s) => s.showInSummary);

  const handleKeyCapture = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!capturingKey) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      onUpdateKeybind(module.id, 'NONE');
    } else {
      const normalized = e.key === ' ' ? 'SPACE' : e.key.toUpperCase();
      onUpdateKeybind(module.id, normalized);
    }
    setCapturingKey(false);
  };

  const formatSummaryValue = (s: ModuleSetting) => {
    if (typeof s.value === 'boolean') return s.value ? 'Enabled' : 'Disabled';
    return `${s.value}${s.unit ?? ''}`;
  };

  const buttonText = module.enabled ? (module.toggleLabel ?? 'ON') : 'OFF';

  return (
    <div
      className={`rounded-lg border transition-all duration-150 ${
        module.enabled
          ? 'bg-[#17202D]/95 border-slate-700/70 hover:border-cyan-400/40'
          : 'bg-[#131A24]/90 border-slate-800/70 hover:border-slate-700'
      } ${compact ? 'px-3 py-2' : 'px-3.5 py-2.5'}`}
    >
      {/* Top row matching screenshot */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-label={`Configure ${module.name}`}
          className="flex items-center gap-2 text-left min-w-0 flex-1 group focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 rounded"
        >
          <span
            className="w-1 h-1 rounded-full shrink-0 transition-colors"
            style={{ backgroundColor: module.enabled ? primaryColor : '#64748b' }}
            aria-hidden="true"
          />
          <span className="text-[13.5px] font-medium text-slate-100 truncate group-hover:text-cyan-200 transition-colors">
            {module.name}
          </span>
          {module.keybind !== 'NONE' && (
            <span className="text-[10px] font-mono text-slate-400 shrink-0">[{module.keybind}]</span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-150 ${
              expanded ? 'rotate-180 text-cyan-300' : 'opacity-60 group-hover:opacity-100'
            }`}
          />
        </button>

        <button
          type="button"
          onClick={() => onToggle(module.id)}
          aria-pressed={module.enabled}
          aria-label={`Toggle ${module.name}`}
          style={
            module.enabled
              ? {
                  borderColor: `${primaryColor}88`,
                  boxShadow: `0 0 10px ${primaryColor}22`,
                  color: '#cffafe',
                }
              : undefined
          }
          className={`px-2.5 py-0.5 rounded text-[11px] font-semibold tracking-wide border transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[26px] ${
            module.enabled
              ? 'bg-cyan-950/55 hover:bg-cyan-900/60'
              : 'bg-slate-800/70 border-slate-600/60 text-slate-400 hover:text-slate-200 hover:border-slate-500'
          }`}
        >
          {buttonText}
        </button>
      </div>

      {/* Sub-settings summary matching screenshot lines */}
      {summarySettings.length > 0 && (
        <div className="mt-1.5 pl-3 space-y-0.5 text-[11.5px] text-slate-400 leading-snug">
          {module.id === 'velocity' ? (
            <div>
              - Horizontal: {module.settings[0]?.value}% | Vertical: {module.settings[1]?.value}%
            </div>
          ) : (
            summarySettings.map((s) => (
              <div key={s.key} className="truncate">
                - {s.label}: <span className="text-slate-300 tabular-nums">{formatSummaryValue(s)}</span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Expandable Inline Settings + Keybind + Dependencies */}
      {expanded && (
        <div className={animationsEnabled ? 'animate-veiryx-tab' : ''}>
          <div className="mt-2.5 pt-2.5 border-t border-slate-700/50 space-y-2.5 text-xs">
            <p className="text-[11px] text-slate-400 leading-relaxed">{module.description}</p>

            {module.dependencies && module.dependencies.length > 0 && (
              <div className="flex items-center gap-1.5 text-[11px] text-purple-300/90">
                <Link2 className="w-3 h-3 shrink-0" />
                <span>
                  Requires:{' '}
                  {module.dependencies
                    .map((depId) => allModules.find((m) => m.id === depId)?.name ?? depId)
                    .join(', ')}
                </span>
              </div>
            )}

            {module.settings.map((setting) => (
              <div key={setting.key} className="space-y-1">
                {setting.type === 'number' && (
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1">
                      <span>{setting.label}</span>
                      <span className="font-mono text-cyan-300 tabular-nums">
                        {setting.value}
                        {setting.unit ?? ''}
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label={`${module.name} ${setting.label}`}
                      min={setting.min ?? 0}
                      max={setting.max ?? 100}
                      step={setting.step ?? 1}
                      value={Number(setting.value)}
                      onChange={(e) => onUpdateSetting(module.id, setting.key, Number(e.target.value))}
                      className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                    />
                  </div>
                )}

                {setting.type === 'mode' && setting.options && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-300">{setting.label}</span>
                    <select
                      aria-label={`${module.name} ${setting.label}`}
                      value={String(setting.value)}
                      onChange={(e) => onUpdateSetting(module.id, setting.key, e.target.value)}
                      className="bg-slate-900/90 border border-slate-700 rounded px-2 py-1 text-[11px] text-cyan-200 focus:outline-none focus:border-cyan-400"
                    >
                      {setting.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {setting.type === 'boolean' && (
                  <label className="flex items-center justify-between gap-2 cursor-pointer py-0.5">
                    <span className="text-[11px] text-slate-300">{setting.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(setting.value)}
                      onChange={(e) => onUpdateSetting(module.id, setting.key, e.target.checked)}
                      className="w-3.5 h-3.5 rounded border-slate-600 bg-slate-900 accent-cyan-400 cursor-pointer"
                    />
                  </label>
                )}
              </div>
            ))}

            {/* Keybind Setter */}
            <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
              <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Keyboard className="w-3 h-3" />
                Keybind
              </span>
              <button
                type="button"
                onClick={() => setCapturingKey((v) => !v)}
                onKeyDown={handleKeyCapture}
                className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                  capturingKey
                    ? 'border-purple-400 bg-purple-950/60 text-purple-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-400/60'
                }`}
              >
                {capturingKey ? 'Press key (ESC clears)...' : module.keybind}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
