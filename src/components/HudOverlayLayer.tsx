import React, { useRef, useState } from 'react';
import { Check, GripHorizontal, RotateCcw } from 'lucide-react';
import type {
  ClientModule,
  ClientTheme,
  HudWidgetConfig,
  InventoryItem,
  PlayerState,
  ToastNotification,
  Waypoint,
} from '../types/client';
import { calculateCompassBearing } from '../utils/worldLogic';

interface HudOverlayLayerProps {
  enabled: boolean;
  editing: boolean;
  guiOpen: boolean;
  widgets: HudWidgetConfig[];
  modules: ClientModule[];
  inventory: InventoryItem[];
  player: PlayerState;
  theme: ClientTheme;
  activeWaypoint: Waypoint | null;
  notifications: ToastNotification[];
  onMoveWidget: (id: string, x: number, y: number) => void;
  onScaleWidget: (id: string, scale: number) => void;
  onExitEdit: () => void;
  onResetLayout: () => void;
}

export const HudOverlayLayer: React.FC<HudOverlayLayerProps> = ({
  enabled,
  editing,
  guiOpen,
  widgets,
  modules,
  inventory,
  player,
  theme,
  activeWaypoint,
  notifications,
  onMoveWidget,
  onScaleWidget,
  onExitEdit,
  onResetLayout,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  if (!enabled && !editing) return null;

  const activeModules = modules
    .filter((m) => m.enabled)
    .sort((a, b) => b.name.length - a.name.length)
    .slice(0, 12);

  const bearing = activeWaypoint
    ? calculateCompassBearing(player.x, player.z, activeWaypoint.x, activeWaypoint.z, player.yaw)
    : null;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!editing || !draggingId || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const xPct = Math.max(1, Math.min(84, ((e.clientX - rect.left) / rect.width) * 100 - 4));
    const yPct = Math.max(1, Math.min(86, ((e.clientY - rect.top) / rect.height) * 100 - 2));
    onMoveWidget(draggingId, Math.round(xPct), Math.round(yPct));
  };

  const renderWidgetContent = (id: string) => {
    switch (id) {
      case 'watermark':
        return (
          <div className="px-3 py-1.5 rounded-lg bg-[#0B111A]/85 border border-cyan-500/35 backdrop-blur-md">
            <span
              className="font-display font-bold text-sm tracking-wide bg-clip-text text-transparent"
              style={{
                backgroundImage: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})`,
              }}
            >
              {theme.watermarkText}
            </span>
            {theme.watermarkShowVersion && (
              <span className="ml-2 text-[11px] font-mono text-slate-400">v2.4 · 26.2</span>
            )}
          </div>
        );
      case 'arraylist':
        return (
          <div className="flex flex-col items-end gap-0.5 pointer-events-none">
            {activeModules.map((m, idx) => (
              <div
                key={m.id}
                className="px-2.5 py-0.5 rounded-l bg-[#0B111A]/85 border-r-2 text-[11px] font-mono text-slate-100 whitespace-nowrap"
                style={{
                  borderRightColor: idx % 2 === 0 ? theme.primary : theme.secondary,
                }}
              >
                {m.name}
              </div>
            ))}
          </div>
        );
      case 'coords':
        return (
          <div className="px-3 py-1.5 rounded-lg bg-[#0B111A]/85 border border-slate-700/70 text-[11px] font-mono text-slate-200 tabular-nums">
            <div>
              XYZ: <span className="text-cyan-300">{player.x}, {player.y}, {player.z}</span>
            </div>
            <div className="text-slate-400">
              {player.dimension} · {player.biome}
            </div>
          </div>
        );
      case 'compass':
        return (
          <div className="px-3 py-1.5 rounded-lg bg-[#0B111A]/85 border border-slate-700/70 text-[11px] font-mono text-slate-200 flex items-center gap-2">
            <span className="text-cyan-300 font-semibold">{bearing?.cardinal ?? 'N'}</span>
            <span className="truncate max-w-[140px]">{activeWaypoint?.name ?? 'No Waypoint'}</span>
            {bearing && <span className="text-purple-300 tabular-nums">{bearing.distance}m</span>}
          </div>
        );
      case 'target':
        return (
          <div className="px-3 py-2 rounded-lg bg-[#0B111A]/85 border border-purple-500/35 w-44 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-white">Target: xKairoPvP</span>
              <span className="font-mono text-cyan-300">16.5 HP</span>
            </div>
            <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: '82%',
                  background: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})`,
                }}
              />
            </div>
          </div>
        );
      case 'armor': {
        const armorSlots = [39, 38, 37, 36].map((s) => inventory.find((i) => i.slot === s));
        return (
          <div className="px-2.5 py-1.5 rounded-lg bg-[#0B111A]/85 border border-slate-700/70 flex items-center gap-2 text-[10.5px] font-mono">
            {armorSlots.map((piece, i) => {
              const label = ['H', 'C', 'L', 'B'][i];
              const pct =
                piece?.durability && piece.maxDurability
                  ? Math.round((piece.durability / piece.maxDurability) * 100)
                  : 0;
              return (
                <span key={label} className={pct > 25 ? 'text-cyan-300' : 'text-amber-300'}>
                  {label}:{piece ? `${pct}%` : '--'}
                </span>
              );
            })}
          </div>
        );
      }
      case 'potions':
        return (
          <div className="px-2.5 py-1.5 rounded-lg bg-[#0B111A]/85 border border-slate-700/70 text-[10.5px] font-mono text-slate-200 space-y-0.5">
            <div className="text-cyan-300">Speed II · 02:14</div>
            <div className="text-rose-300">Strength II · 01:08</div>
          </div>
        );
      case 'telemetry':
      default:
        return (
          <div className="px-3 py-1.5 rounded-lg bg-[#0B111A]/85 border border-slate-700/70 text-[11px] font-mono text-slate-300 tabular-nums">
            <span className="text-emerald-400">{player.fps} FPS</span> ·{' '}
            <span className="text-cyan-300">{player.ping}ms</span> ·{' '}
            <span>{player.cps} CPS</span>
          </div>
        );
    }
  };

  return (
    <>
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerUp={() => setDraggingId(null)}
        className={`fixed inset-0 ${editing ? 'z-50 bg-black/55 backdrop-blur-[2px]' : 'z-10 pointer-events-none'}`}
      >
      {editing && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F1621] border border-cyan-400/60 shadow-2xl">
          <span className="text-xs font-medium text-cyan-100">
            HUD Editor Active — Drag any widget to reposition
          </span>
          <button
            type="button"
            onClick={onResetLayout}
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
          <button
            type="button"
            onClick={onExitEdit}
            className="px-3 py-1 rounded bg-cyan-500/25 hover:bg-cyan-500/35 border border-cyan-400 text-xs font-semibold text-cyan-100 flex items-center gap-1 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Done
          </button>
        </div>
      )}

      {/* Hide overlapping corner widgets when main GUI window is open (shown cleanly when minimized or in HUD Editor) */}
      {(!guiOpen || editing) &&
        widgets
          .filter((w) => w.visible)
          .map((w) => {
            const isRightAnchored = !editing && w.id === 'arraylist' && w.x >= 70;
            return (
              <div
                key={w.id}
                style={{
                  left: isRightAnchored ? undefined : `${w.x}%`,
                  right: isRightAnchored ? '1.5%' : undefined,
                  top: `${w.y}%`,
                  transform: `scale(${w.scale})`,
                  transformOrigin: isRightAnchored ? 'top right' : 'top left',
                }}
                onPointerDown={() => editing && setDraggingId(w.id)}
                className={`absolute select-none ${
                  editing
                    ? 'pointer-events-auto cursor-grab active:cursor-grabbing ring-1 ring-cyan-400/70 rounded-lg p-0.5 bg-cyan-950/20'
                    : ''
                }`}
              >
                {editing && (
                  <div className="flex items-center justify-between gap-2 px-1.5 py-0.5 text-[10px] font-mono text-cyan-200 bg-slate-900/90 rounded-t">
                    <span className="flex items-center gap-1">
                      <GripHorizontal className="w-3 h-3" />
                      {w.label}
                    </span>
                    <input
                      type="range"
                      aria-label={`Scale ${w.label}`}
                      min={0.75}
                      max={1.35}
                      step={0.05}
                      value={w.scale}
                      onPointerDown={(e) => e.stopPropagation()}
                      onChange={(e) => onScaleWidget(w.id, Number(e.target.value))}
                      className="w-12 h-1 accent-cyan-400"
                    />
                  </div>
                )}
                {renderWidgetContent(w.id)}
              </div>
            );
          })}

      </div>

      {/* Toast Notification Stack (top-level fixed z-40 so it sits cleanly above the client window) */}
      <div className="fixed bottom-4 right-4 z-40 space-y-2 w-72 max-w-[85vw] pointer-events-none">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`rounded-lg bg-[#0F1722]/95 border backdrop-blur-md px-3 py-2 shadow-xl ${
              theme.animationsEnabled ? 'animate-veiryx-toast' : ''
            } ${
              n.kind === 'discovery'
                ? 'border-cyan-400/60'
                : n.kind === 'warning'
                  ? 'border-amber-400/60'
                  : n.kind === 'combat'
                    ? 'border-purple-400/60'
                    : 'border-slate-700'
            }`}
          >
            <div className="text-xs font-semibold text-white">{n.title}</div>
            <div className="text-[11px] text-slate-300 leading-snug">{n.message}</div>
          </div>
        ))}
      </div>
    </>
  );
};
