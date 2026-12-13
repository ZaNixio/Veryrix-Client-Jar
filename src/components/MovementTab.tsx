import React, { useEffect, useState } from 'react';
import { Activity, ArrowDown, Feather, Ghost, Play, Square } from 'lucide-react';
import type { ClientModule, InventoryItem, ParkourNode } from '../types/client';
import { ModuleCard } from './ModuleCard';

interface MovementTabProps {
  modules: ClientModule[];
  inventory: InventoryItem[];
  primaryColor: string;
  animationsEnabled: boolean;
  onToggleModule: (id: string) => void;
  onUpdateSetting: (moduleId: string, settingKey: string, value: number | string | boolean) => void;
  onUpdateKeybind: (moduleId: string, key: string) => void;
  onElytraSwap: () => void;
}

export const MovementTab: React.FC<MovementTabProps> = ({
  modules,
  inventory,
  primaryColor,
  animationsEnabled,
  onToggleModule,
  onUpdateSetting,
  onUpdateKeybind,
  onElytraSwap,
}) => {
  const movementModules = modules.filter((m) => m.category === 'MOVEMENT');
  const flyEnabled = modules.find((m) => m.id === 'fly')?.enabled ?? false;
  const speedEnabled = modules.find((m) => m.id === 'speed')?.enabled ?? false;

  const [speedHistory, setSpeedHistory] = useState<number[]>([4.3, 5.6, 7.2, 8.1, 7.8, 9.4, 11.2, 10.6, 12.1, 11.4]);
  const [fallHeight, setFallHeight] = useState(14);
  const [isRecordingGhost, setIsRecordingGhost] = useState(false);
  const [isPlayingGhost, setIsPlayingGhost] = useState(false);
  const [ghostFrame, setGhostFrame] = useState(0);
  const [ghostRoute, setGhostRoute] = useState<ParkourNode[]>([
    { t: 0, x: 20, y: 78, z: 0, onGround: true },
    { t: 1, x: 58, y: 78, z: 0, onGround: true },
    { t: 2, x: 96, y: 52, z: 0, onGround: false },
    { t: 3, x: 138, y: 48, z: 0, onGround: false },
    { t: 4, x: 180, y: 66, z: 0, onGround: true },
    { t: 5, x: 222, y: 42, z: 0, onGround: false },
    { t: 6, x: 266, y: 58, z: 0, onGround: true },
  ]);

  const chestEquipped = inventory.find((i) => i.slot === 38);
  const hasElytraEquipped = chestEquipped?.id.includes('elytra') ?? false;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSpeedHistory((prev) => {
        const base = flyEnabled ? 16.5 : speedEnabled ? 8.8 : 4.3;
        const nextVal = Number((base + (Math.random() - 0.5) * 1.8).toFixed(1));
        return [...prev.slice(-17), Math.max(0.5, nextVal)];
      });
    }, 1200);
    return () => window.clearInterval(timer);
  }, [flyEnabled, speedEnabled]);

  useEffect(() => {
    if (!isPlayingGhost) return;
    const timer = window.setInterval(() => {
      setGhostFrame((f) => (f + 1) % ghostRoute.length);
    }, 380);
    return () => window.clearInterval(timer);
  }, [isPlayingGhost, ghostRoute.length]);

  const currentSpeed = speedHistory[speedHistory.length - 1] ?? 4.3;
  const landingSafety = fallHeight <= 3 ? 'Safe (0 dmg)' : modules.find((m) => m.id === 'nofall')?.enabled ? 'Mitigated (NoFall ON)' : `Danger (-${Math.max(1, fallHeight - 3)} HP)`;

  const handleRecordStep = () => {
    const last = ghostRoute[ghostRoute.length - 1];
    const nextX = last ? (last.x + 38) % 280 : 24;
    const nextY = 36 + Math.round(Math.random() * 42);
    setGhostRoute((prev) => [
      ...prev.slice(-9),
      { t: prev.length, x: Math.max(18, nextX), y: nextY, z: 0, onGround: nextY > 64 },
    ]);
  };

  return (
    <div className="space-y-4">
      {/* Top Telemetry Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Speed Graph */}
        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              Speed Graph
            </span>
            <span className="text-xs font-mono font-semibold text-white tabular-nums">{currentSpeed} b/s</span>
          </div>
          <svg viewBox="0 0 180 48" className="w-full h-12 bg-[#0A1018] rounded border border-slate-800/80">
            <polyline
              fill="none"
              stroke={primaryColor}
              strokeWidth="2"
              points={speedHistory
                .map((v, i) => `${(i / Math.max(1, speedHistory.length - 1)) * 176 + 2},${44 - Math.min(40, (v / 20) * 40)}`)
                .join(' ')}
            />
          </svg>
          <div className="text-[11px] text-slate-400 font-mono flex items-center justify-between">
            <span>Jump: 1.25m · 4.18m</span>
            <span className="text-cyan-300">
              Sneak: {modules.find((m) => m.id === 'auto_sneak')?.enabled ? 'ON' : 'OFF'}
            </span>
          </div>
        </div>

        {/* Fall Distance & Landing Assistant */}
        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <ArrowDown className="w-3.5 h-3.5" />
              Fall HUD &amp; Landing
            </span>
            <span className="text-xs font-mono text-white tabular-nums">{fallHeight}m</span>
          </div>
          <input
            type="range"
            aria-label="Simulated fall distance"
            min={1}
            max={40}
            value={fallHeight}
            onChange={(e) => setFallHeight(Number(e.target.value))}
            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
          />
          <div className="text-[11px] font-mono text-slate-300">
            Impact: <span className={fallHeight > 3 && !modules.find((m) => m.id === 'nofall')?.enabled ? 'text-rose-400' : 'text-emerald-400'}>{landingSafety}</span>
          </div>
        </div>

        {/* Elytra Swap */}
        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
              <Feather className="w-3.5 h-3.5" />
              Elytra Quick Swap
            </span>
            <span className="text-[11px] font-mono text-slate-400">[G]</span>
          </div>
          <div className="text-xs text-slate-200">
            Chest Slot: <span className="font-semibold text-cyan-300">{chestEquipped?.name ?? 'Empty'}</span>
          </div>
          <button
            type="button"
            onClick={onElytraSwap}
            className="w-full py-1.5 px-3 rounded-lg bg-purple-950/60 hover:bg-purple-900/60 border border-purple-400/50 text-xs font-medium text-purple-100 cursor-pointer"
          >
            {hasElytraEquipped ? 'Swap to Chestplate' : 'Swap to Elytra'}
          </button>
        </div>

        {/* Parkour Ghost Route Recorder */}
        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Ghost className="w-3.5 h-3.5" />
              Parkour Ghost ({ghostRoute.length} pts)
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsPlayingGhost((v) => !v)}
                aria-label={isPlayingGhost ? 'Stop ghost replay' : 'Play ghost replay'}
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
              >
                {isPlayingGhost ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsRecordingGhost((v) => !v);
                  if (!isRecordingGhost) handleRecordStep();
                }}
                className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                  isRecordingGhost
                    ? 'bg-rose-950/70 border-rose-400 text-rose-200'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                {isRecordingGhost ? 'Rec+' : 'Add Pt'}
              </button>
            </div>
          </div>

          <svg viewBox="0 0 290 95" className="w-full h-14 bg-[#0A1018] rounded border border-slate-800/80">
            <polyline
              fill="none"
              stroke="rgba(168,85,247,0.6)"
              strokeWidth="2"
              strokeDasharray="4 2"
              points={ghostRoute.map((n) => `${n.x},${n.y}`).join(' ')}
            />
            {ghostRoute[ghostFrame] && (
              <circle
                cx={ghostRoute[ghostFrame].x}
                cy={ghostRoute[ghostFrame].y}
                r="5"
                fill="rgba(34,211,238,0.85)"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            )}
          </svg>
        </div>
      </div>

      {/* All Movement Modules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {movementModules.map((mod) => (
          <ModuleCard
            key={mod.id}
            module={mod}
            allModules={modules}
            primaryColor={primaryColor}
            animationsEnabled={animationsEnabled}
            onToggle={onToggleModule}
            onUpdateSetting={onUpdateSetting}
            onUpdateKeybind={onUpdateKeybind}
          />
        ))}
      </div>
    </div>
  );
};
