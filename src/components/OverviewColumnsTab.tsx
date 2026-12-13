import React, { useState } from 'react';
import { Crosshair, Flame, Shield, Sparkles, Swords } from 'lucide-react';
import type { ClientModule, ClientSessionStats, CombatEvent, InventoryItem, PlayerState } from '../types/client';
import { ModuleCard } from './ModuleCard';
import { playHitSound, type HitSoundPreset } from '../utils/soundEngine';
import { simulateProjectileArc } from '../utils/worldLogic';

interface OverviewColumnsTabProps {
  modules: ClientModule[];
  primaryColor: string;
  animationsEnabled: boolean;
  player: PlayerState;
  combatEvents: CombatEvent[];
  sessionStats: ClientSessionStats;
  inventory: InventoryItem[];
  onToggle: (id: string) => void;
  onUpdateSetting: (moduleId: string, settingKey: string, value: number | string | boolean) => void;
  onUpdateKeybind: (moduleId: string, key: string) => void;
  onSimulateCombatHit: (isCrit: boolean, popTotem?: boolean) => void;
  onTriggerAutoTotem: () => void;
}

export const OverviewColumnsTab: React.FC<OverviewColumnsTabProps> = ({
  modules,
  primaryColor,
  animationsEnabled,
  combatEvents,
  sessionStats,
  inventory,
  onToggle,
  onUpdateSetting,
  onUpdateKeybind,
  onSimulateCombatHit,
  onTriggerAutoTotem,
}) => {
  const [showCombatLab, setShowCombatLab] = useState(false);
  const [targetHp, setTargetHp] = useState(16.5);
  const [combo, setCombo] = useState(4);
  const [projectilePitch, setProjectilePitch] = useState(28);
  const [hitBurstKey, setHitBurstKey] = useState(0);

  const combatCore = modules.filter((m) => m.overviewColumn === 'COMBAT');
  const combatExtra = modules.filter((m) => m.category === 'COMBAT' && !m.overviewColumn);
  const movementCore = modules.filter((m) => m.overviewColumn === 'MOVEMENT');
  const renderUtilCore = modules.filter((m) => m.overviewColumn === 'RENDER_UTILITIES');

  const hitSoundMod = modules.find((m) => m.id === 'hitsounds');
  const hitSoundPreset = (hitSoundMod?.settings.find((s) => s.key === 'preset')?.value as HitSoundPreset) ?? 'Crit';
  const hitSoundPitch = Number(hitSoundMod?.settings.find((s) => s.key === 'pitch')?.value ?? 1);

  const projMod = modules.find((m) => m.id === 'projectile_predictor');
  const hitboxOn = modules.find((m) => m.id === 'hitbox_visualizer')?.enabled ?? false;
  const equippedArmor = [39, 38, 37, 36]
    .map((slot) => inventory.find((i) => i.slot === slot))
    .filter((i): i is InventoryItem => Boolean(i));
  const projItem = String(projMod?.settings.find((s) => s.key === 'projectile')?.value ?? 'Bow');
  const arcPoints = simulateProjectileArc({
    velocity: projItem === 'Ender Pearl' ? 1.5 : projItem === 'Splash Potion' ? 0.9 : 2.6,
    pitchDeg: projectilePitch,
    gravity: projItem === 'Splash Potion' ? 0.05 : 0.03,
    drag: 0.99,
    steps: 28,
  });

  const handleTestAttack = (isCrit: boolean) => {
    if (hitSoundMod?.enabled) {
      playHitSound(hitSoundPreset, 0.35, hitSoundPitch);
    }
    const dmg = isCrit ? 9.5 : 6.0;
    setTargetHp((hp) => {
      const next = hp - dmg;
      if (next <= 0) {
        onSimulateCombatHit(isCrit, true);
        return 20;
      }
      onSimulateCombatHit(isCrit, false);
      return Number(next.toFixed(1));
    });
    setCombo((c) => c + 1);
    setHitBurstKey((k) => k + 1);
  };

  return (
    <div className="space-y-4">
      {/* Exact 3-column layout from the screenshot */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
        {/* Column 1: COMBAT */}
        <section className="rounded-xl bg-[#0F1621]/85 border border-slate-800/80 p-3 space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[13px] font-semibold tracking-wider uppercase text-cyan-300">
              COMBAT
            </h2>
            <button
              type="button"
              onClick={() => setShowCombatLab((v) => !v)}
              className="text-[11px] font-medium text-purple-300 hover:text-cyan-200 transition-colors cursor-pointer"
            >
              {showCombatLab ? 'Hide Combat HUD' : 'Combat Lab +'}
            </button>
          </div>
          <div className="space-y-2">
            {combatCore.map((mod) => (
              <ModuleCard
                key={mod.id}
                module={mod}
                allModules={modules}
                primaryColor={primaryColor}
                animationsEnabled={animationsEnabled}
                onToggle={onToggle}
                onUpdateSetting={onUpdateSetting}
                onUpdateKeybind={onUpdateKeybind}
              />
            ))}
          </div>

          {/* Expanded Combat Modules */}
          <div className="pt-2 border-t border-slate-800/80 space-y-2">
            <div className="px-1 text-[11px] font-medium text-slate-400">
              Combat Visuals & Telemetry
            </div>
            {combatExtra.map((mod) => (
              <ModuleCard
                key={mod.id}
                module={mod}
                allModules={modules}
                primaryColor={primaryColor}
                animationsEnabled={animationsEnabled}
                onToggle={onToggle}
                onUpdateSetting={onUpdateSetting}
                onUpdateKeybind={onUpdateKeybind}
                compact
              />
            ))}
          </div>
        </section>

        {/* Column 2: MOVEMENT */}
        <section className="rounded-xl bg-[#0F1621]/85 border border-slate-800/80 p-3 space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[13px] font-semibold tracking-wider uppercase text-cyan-300">
              MOVEMENT
            </h2>
            <span className="text-[11px] text-slate-400 font-mono tabular-nums">
              {movementCore.filter((m) => m.enabled).length}/{movementCore.length} active
            </span>
          </div>
          <div className="space-y-2">
            {movementCore.map((mod) => (
              <ModuleCard
                key={mod.id}
                module={mod}
                allModules={modules}
                primaryColor={primaryColor}
                animationsEnabled={animationsEnabled}
                onToggle={onToggle}
                onUpdateSetting={onUpdateSetting}
                onUpdateKeybind={onUpdateKeybind}
              />
            ))}
          </div>
        </section>

        {/* Column 3: RENDER & UTILITIES */}
        <section className="rounded-xl bg-[#0F1621]/85 border border-slate-800/80 p-3 space-y-2.5 md:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[13px] font-semibold tracking-wider uppercase text-cyan-300">
              RENDER &amp; UTILITIES
            </h2>
            <span className="text-[11px] text-slate-400 font-mono tabular-nums">
              {renderUtilCore.filter((m) => m.enabled).length}/{renderUtilCore.length} active
            </span>
          </div>
          <div className="space-y-2">
            {renderUtilCore.map((mod) => (
              <ModuleCard
                key={mod.id}
                module={mod}
                allModules={modules}
                primaryColor={primaryColor}
                animationsEnabled={animationsEnabled}
                onToggle={onToggle}
                onUpdateSetting={onUpdateSetting}
                onUpdateKeybind={onUpdateKeybind}
              />
            ))}
          </div>
        </section>
      </div>

      {/* Expandable Interactive Combat Telemetry, HitSounds, Hitbox & Projectile Predictor */}
      {showCombatLab && (
        <div className="rounded-xl bg-[#0F1621]/95 border border-cyan-500/30 p-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Target HUD & Combo + Hit Tester */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5" />
                Target HUD &amp; Hit Tester
              </h3>
              <span className="text-xs font-mono text-purple-300 tabular-nums">Combo: {combo}x</span>
            </div>

            <div className="rounded-lg bg-[#151D2B] border border-slate-700/60 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-white">xKairoPvP</div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    3.4m · Netherite · {sessionStats.totemsPopped} Totems Popped
                  </div>
                </div>
                <div className="text-right font-mono">
                  <div className="text-sm font-bold text-cyan-300 tabular-nums">{targetHp} HP</div>
                  <div className="text-[10px] text-slate-400 tabular-nums">
                    Hits: {sessionStats.hitsLanded} · {sessionStats.damageDealt} DMG
                  </div>
                </div>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-purple-500 transition-all duration-150"
                  style={{ width: `${Math.max(5, (targetHp / 20) * 100)}%` }}
                />
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleTestAttack(false)}
                  className="flex-1 py-1.5 px-2 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-slate-100 border border-slate-600/60 cursor-pointer whitespace-nowrap"
                >
                  Hit (-6.0)
                </button>
                <button
                  type="button"
                  onClick={() => handleTestAttack(true)}
                  className="flex-1 py-1.5 px-2 rounded bg-cyan-950/70 hover:bg-cyan-900/70 text-[11px] font-medium text-cyan-200 border border-cyan-400/50 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Flame className="w-3 h-3" />
                  Crit (-9.5)
                </button>
                <button
                  type="button"
                  onClick={onTriggerAutoTotem}
                  className="flex-1 py-1.5 px-2 rounded bg-purple-950/70 hover:bg-purple-900/70 text-[11px] font-medium text-purple-200 border border-purple-400/50 cursor-pointer whitespace-nowrap"
                >
                  Test AutoTotem
                </button>
              </div>
              {hitBurstKey > 0 && (
                <div className="text-[11px] text-cyan-300/90 font-mono flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3" />
                  HitSound ({hitSoundPreset}) + Damage Indicator triggered (#{hitBurstKey})
                </div>
              )}
            </div>
          </div>

          {/* Projectile Predictor & Hitbox Visualizer */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5" />
                Projectile &amp; Hitbox ({projItem})
              </h3>
              <button
                type="button"
                onClick={() => onToggle('hitbox_visualizer')}
                className={`text-[11px] font-mono px-2 py-0.5 rounded border cursor-pointer ${
                  hitboxOn
                    ? 'bg-cyan-950/70 border-cyan-400/60 text-cyan-200'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                Hitbox: {hitboxOn ? 'ON' : 'OFF'}
              </button>
            </div>
            <div className="rounded-lg bg-[#151D2B] border border-slate-700/60 p-3 space-y-2">
              <svg viewBox="0 0 240 90" className="w-full h-24 bg-[#0B1018] rounded border border-slate-800">
                <line x1="0" y1="82" x2="240" y2="82" stroke="#334155" strokeWidth="1" />
                <rect
                  x="190"
                  y="54"
                  width="16"
                  height="28"
                  fill={hitboxOn ? 'rgba(34,211,238,0.12)' : 'none'}
                  stroke={hitboxOn ? '#22d3ee' : '#a855f7'}
                  strokeWidth={hitboxOn ? '1.6' : '1.2'}
                  strokeDasharray={hitboxOn ? undefined : '3 2'}
                />
                {hitboxOn && (
                  <>
                    <line x1="190" y1="60" x2="206" y2="60" stroke="#f43f5e" strokeWidth="1.2" />
                    <line x1="198" y1="60" x2="178" y2="60" stroke="#22d3ee" strokeWidth="1" strokeOpacity="0.8" />
                  </>
                )}
                <polyline
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="2"
                  points={arcPoints
                    .map((p) => `${Math.min(235, 10 + p.x * 4.5)},${Math.max(6, Math.min(82, 82 - p.y * 4.2))}`)
                    .join(' ')}
                />
              </svg>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  aria-label="Projectile Launch Pitch"
                  min={-15}
                  max={75}
                  value={projectilePitch}
                  onChange={(e) => setProjectilePitch(Number(e.target.value))}
                  className="flex-1 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                />
                <span className="text-[11px] font-mono text-slate-300 tabular-nums shrink-0">{projectilePitch}°</span>
              </div>
            </div>
          </div>

          {/* Armor Durability HUD & Combat Timeline */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              Armor HUD &amp; Combat Timeline
            </h3>
            <div className="grid grid-cols-4 gap-1.5">
              {equippedArmor.map((piece) => {
                const pct =
                  piece.durability && piece.maxDurability
                    ? Math.round((piece.durability / piece.maxDurability) * 100)
                    : 100;
                return (
                  <div
                    key={piece.slot}
                    className="rounded bg-[#151D2B] border border-slate-700/60 px-2 py-1 text-center"
                  >
                    <div className="text-[10px] text-slate-300 truncate">{piece.name.split(' ').pop()}</div>
                    <div className={`text-[11px] font-mono font-bold tabular-nums ${pct <= 25 ? 'text-amber-300' : 'text-cyan-300'}`}>
                      {pct}%
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="rounded-lg bg-[#151D2B] border border-slate-700/60 p-2.5 space-y-1 max-h-24 overflow-y-auto">
              {combatEvents.slice(0, 4).map((ev) => (
                <div key={ev.id} className="flex items-center justify-between text-[11px] py-0.5 border-b border-slate-800/70 last:border-0">
                  <span className="text-slate-400 font-mono tabular-nums">{ev.timestamp}</span>
                  <span className="text-slate-200 truncate px-2">
                    {ev.type.toUpperCase()} · {ev.target}
                  </span>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {ev.damage > 0 ? `-${ev.damage}` : 'POP'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
