import React, { useEffect, useState } from 'react';
import { Crosshair, Eye, Gauge } from 'lucide-react';
import type { ClientModule, PlayerState } from '../types/client';
import { ModuleCard } from './ModuleCard';

interface RenderTabProps {
  modules: ClientModule[];
  player: PlayerState;
  primaryColor: string;
  animationsEnabled: boolean;
  onToggleModule: (id: string) => void;
  onUpdateSetting: (moduleId: string, settingKey: string, value: number | string | boolean) => void;
  onUpdateKeybind: (moduleId: string, key: string) => void;
}

export const RenderTab: React.FC<RenderTabProps> = ({
  modules,
  player,
  primaryColor,
  animationsEnabled,
  onToggleModule,
  onUpdateSetting,
  onUpdateKeybind,
}) => {
  const renderModules = modules.filter((m) => m.category === 'RENDER');
  const [hoveringTarget, setHoveringTarget] = useState(false);
  const [fpsHistory, setFpsHistory] = useState<number[]>([232, 240, 238, 224, 244, 241, 235, 240, 242, 239]);
  const [pingHistory, setPingHistory] = useState<number[]>([24, 26, 23, 28, 25, 24, 22, 27, 24, 23]);

  const espOn = modules.find((m) => m.id === 'esp')?.enabled ?? false;
  const tracersOn = modules.find((m) => m.id === 'tracers')?.enabled ?? false;
  const breadcrumbsOn = modules.find((m) => m.id === 'breadcrumbs')?.enabled ?? false;
  const storageEspOn = modules.find((m) => m.id === 'storage_esp')?.enabled ?? false;
  const blockEspOn = modules.find((m) => m.id === 'block_esp')?.enabled ?? false;
  const entityTrailsOn = modules.find((m) => m.id === 'entity_trails')?.enabled ?? false;
  const nametagsOn = modules.find((m) => m.id === 'nametags')?.enabled ?? false;
  const crosshairMod = modules.find((m) => m.id === 'custom_crosshair');
  const crosshairShape = String(crosshairMod?.settings.find((s) => s.key === 'shape')?.value ?? 'Cross + Dot');
  const crosshairSize = Number(crosshairMod?.settings.find((s) => s.key === 'size')?.value ?? 8);
  const dynamicCrosshair = Boolean(crosshairMod?.settings.find((s) => s.key === 'dynamic')?.value ?? true);

  useEffect(() => {
    const id = window.setInterval(() => {
      setFpsHistory((prev) => [...prev.slice(-15), Math.round(player.fps + (Math.random() - 0.5) * 14)]);
      setPingHistory((prev) => [...prev.slice(-15), Math.max(12, Math.round(player.ping + (Math.random() - 0.5) * 8))]);
    }, 1400);
    return () => window.clearInterval(id);
  }, [player.fps, player.ping]);

  const spread = dynamicCrosshair && hoveringTarget ? 4 : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Live Render & Crosshair Viewport Preview */}
        <div className="lg:col-span-2 rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5" />
              Live Render &amp; Dynamic Crosshair Preview
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              Hover target to test Dynamic Crosshair
            </span>
          </div>

          <div
            className="relative w-full h-48 rounded-lg bg-gradient-to-b from-[#0b1220] via-[#101b2d] to-[#0a1019] border border-slate-800 overflow-hidden"
            onMouseLeave={() => setHoveringTarget(false)}
          >
            {/* Floor perspective grid */}
            <svg viewBox="0 0 400 180" className="w-full h-full">
              <line x1="0" y1="115" x2="400" y2="115" stroke="rgba(148,163,184,0.16)" strokeWidth="1" />
              {/* Breadcrumbs path */}
              {breadcrumbsOn && (
                <polyline
                  fill="none"
                  stroke="#a855f7"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  points="40,165 95,148 145,142 195,134 210,126"
                />
              )}

              {/* Entity Trails ribbon */}
              {entityTrailsOn && (
                <polyline
                  fill="none"
                  stroke="rgba(34,211,238,0.45)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  points="322,124 302,118 286,112 266,98"
                />
              )}

              {/* Block ESP */}
              {blockEspOn && (
                <g>
                  <rect x="330" y="114" width="22" height="22" fill="rgba(56,189,248,0.18)" stroke="#38bdf8" strokeWidth="1.5" />
                  <text x="322" y="108" fill="#7dd3fc" fontSize="8.5" fontFamily="JetBrains Mono">
                    Spawner
                  </text>
                </g>
              )}

              {/* Storage ESP Chest */}
              {storageEspOn && (
                <g>
                  <rect x="64" y="102" width="26" height="24" fill="rgba(245,158,11,0.22)" stroke="#f59e0b" strokeWidth="1.5" />
                  <text x="64" y="96" fill="#fcd34d" fontSize="9" fontFamily="JetBrains Mono">
                    Shulker
                  </text>
                </g>
              )}

              {/* Target Player Entity */}
              <g
                onMouseEnter={() => setHoveringTarget(true)}
                className="cursor-crosshair"
              >
                <rect x="250" y="64" width="32" height="62" fill="rgba(34,211,238,0.16)" rx="2" />
                {espOn && (
                  <rect
                    x="247"
                    y="61"
                    width="38"
                    height="68"
                    fill="none"
                    stroke={hoveringTarget ? '#f43f5e' : primaryColor}
                    strokeWidth="1.8"
                  />
                )}
                {nametagsOn && (
                  <g>
                    <rect x="229" y="42" width="74" height="15" rx="3" fill="rgba(10,15,24,0.88)" stroke="rgba(56,189,248,0.45)" />
                    <text x="234" y="52" fill="#e2e8f0" fontSize="8.5" fontFamily="JetBrains Mono">
                      AlexPvP 18.0♥
                    </text>
                  </g>
                )}
              </g>

              {/* Tracer line */}
              {tracersOn && (
                <line
                  x1="200"
                  y1="90"
                  x2="266"
                  y2="95"
                  stroke={primaryColor}
                  strokeWidth="1.2"
                  strokeOpacity="0.7"
                />
              )}

              {/* Custom / Dynamic Crosshair in Center (200, 90) */}
              {crosshairMod?.enabled && (
                <g stroke={hoveringTarget ? '#f43f5e' : primaryColor} strokeWidth="1.8">
                  {crosshairShape === 'Circle' ? (
                    <circle cx="200" cy="90" r={crosshairSize + spread} fill="none" />
                  ) : (
                    <>
                      <line x1={200 - crosshairSize - spread} y1="90" x2={200 - 3 - spread} y2="90" />
                      <line x1={200 + 3 + spread} y1="90" x2={200 + crosshairSize + spread} y2="90" />
                      {crosshairShape !== 'T-Cross' && (
                        <line x1="200" y1={90 - crosshairSize - spread} x2="200" y2={90 - 3 - spread} />
                      )}
                      <line x1="200" y1={90 + 3 + spread} x2="200" y2={90 + crosshairSize + spread} />
                    </>
                  )}
                  <circle cx="200" cy="90" r="1.4" fill="#ffffff" stroke="none" />
                </g>
              )}
            </svg>
          </div>
        </div>

        {/* FPS & Ping Graphs + HUD Readout */}
        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
            <Gauge className="w-3.5 h-3.5" />
            FPS &amp; Ping Performance
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono">
              <span className="text-slate-400">FPS Graph</span>
              <span className="text-emerald-400 tabular-nums">{fpsHistory[fpsHistory.length - 1]} FPS</span>
            </div>
            <svg viewBox="0 0 180 40" className="w-full h-10 bg-[#0A1018] rounded border border-slate-800">
              <polyline
                fill="none"
                stroke="#34d399"
                strokeWidth="1.8"
                points={fpsHistory
                  .map((v, i) => `${(i / Math.max(1, fpsHistory.length - 1)) * 176 + 2},${38 - Math.min(34, (v / 280) * 34)}`)
                  .join(' ')}
              />
            </svg>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono">
              <span className="text-slate-400">Ping Graph</span>
              <span className="text-cyan-300 tabular-nums">{pingHistory[pingHistory.length - 1]} ms</span>
            </div>
            <svg viewBox="0 0 180 40" className="w-full h-10 bg-[#0A1018] rounded border border-slate-800">
              <polyline
                fill="none"
                stroke="#22d3ee"
                strokeWidth="1.8"
                points={pingHistory
                  .map((v, i) => `${(i / Math.max(1, pingHistory.length - 1)) * 176 + 2},${38 - Math.min(34, (v / 80) * 34)}`)
                  .join(' ')}
              />
            </svg>
          </div>

          <div className="rounded-lg bg-[#141D2B] border border-slate-800 p-2 text-[11px] font-mono text-slate-300 space-y-0.5">
            <div className="flex items-center gap-1.5 text-purple-300">
              <Crosshair className="w-3 h-3" />
              <span>Direction: NE ({player.yaw}°)</span>
            </div>
            <div>Biome: {player.biome} · Speed II (02:14)</div>
          </div>
        </div>
      </div>

      {/* Render Modules */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {renderModules.map((mod) => (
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
