import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Compass,
  GitBranch,
  Globe,
  MapPin,
  Plus,
  Skull,
  Trash2,
} from 'lucide-react';
import type {
  ChunkRecord,
  ClientModule,
  ClientSessionStats,
  DimensionId,
  PlayerState,
  PortalNode,
  Waypoint,
  WorldSnapshot,
} from '../types/client';
import {
  addExploredChunkUnique,
  autoLinkPortals,
  calculateCompassBearing,
  calculatePortalPartnerCoords,
  coordsToChunk,
} from '../utils/worldLogic';
import { ModuleCard } from './ModuleCard';

interface WorldTabProps {
  modules: ClientModule[];
  player: PlayerState;
  chunks: ChunkRecord[];
  waypoints: Waypoint[];
  selectedWaypointId: string;
  portals: PortalNode[];
  snapshots: WorldSnapshot[];
  sessionStats: ClientSessionStats;
  primaryColor: string;
  animationsEnabled: boolean;
  onToggleModule: (id: string) => void;
  onUpdateSetting: (moduleId: string, settingKey: string, value: number | string | boolean) => void;
  onUpdateKeybind: (moduleId: string, key: string) => void;
  onMovePlayer: (dx: number, dz: number, dimension?: DimensionId) => void;
  onSetChunks: (next: ChunkRecord[]) => void;
  onSetWaypoints: (next: Waypoint[]) => void;
  onSelectWaypointId: (id: string) => void;
  onSetPortals: (next: PortalNode[]) => void;
  onSetSnapshots: (next: WorldSnapshot[]) => void;
  onNotify: (title: string, message: string, kind?: 'info' | 'discovery' | 'warning' | 'combat') => void;
}

const BIOME_COLORS: Record<string, string> = {
  Plains: '#2e6f40',
  'Dark Forest': '#1d442b',
  Taiga: '#25524b',
  'Deep Dark': '#112233',
  'Stony Peaks': '#52606d',
  'Cherry Grove': '#7c3f63',
  'End Midlands': '#4b3b69',
  'Crimson Forest': '#6d232b',
};

export const WorldTab: React.FC<WorldTabProps> = ({
  modules,
  player,
  chunks,
  waypoints,
  selectedWaypointId,
  portals,
  snapshots,
  sessionStats,
  primaryColor,
  animationsEnabled,
  onToggleModule,
  onUpdateSetting,
  onUpdateKeybind,
  onMovePlayer,
  onSetChunks,
  onSetWaypoints,
  onSelectWaypointId,
  onSetPortals,
  onSetSnapshots,
  onNotify,
}) => {
  const [wpName, setWpName] = useState('');
  const [wpX, setWpX] = useState(String(player.x));
  const [wpY, setWpY] = useState(String(player.y));
  const [wpZ, setWpZ] = useState(String(player.z));
  const [wpGroup, setWpGroup] = useState('Exploration');

  const [portalName, setPortalName] = useState('');
  const [portalDim, setPortalDim] = useState<'Overworld' | 'Nether'>('Overworld');
  const [portalX, setPortalX] = useState('400');
  const [portalY, setPortalY] = useState('68');
  const [portalZ, setPortalZ] = useState('-320');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldModules = modules.filter((m) => m.category === 'WORLD');
  const currentChunk = coordsToChunk(player.x, player.z);

  const dimChunks = useMemo(
    () => chunks.filter((c) => c.dimension === player.dimension),
    [chunks, player.dimension],
  );

  const activeWaypoint = waypoints.find((w) => w.id === selectedWaypointId) ?? waypoints[0] ?? null;
  const compassData = activeWaypoint
    ? calculateCompassBearing(player.x, player.z, activeWaypoint.x, activeWaypoint.z, player.yaw)
    : null;

  const portalCalc = calculatePortalPartnerCoords(
    Number(portalX) || 0,
    Number(portalY) || 64,
    Number(portalZ) || 0,
    portalDim,
  );

  // Render World Map Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#080C14';
    ctx.fillRect(0, 0, w, h);

    const tileSize = 18;
    const centerCx = currentChunk.cx;
    const centerCz = currentChunk.cz;

    // Subtle chunk grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let x = (w / 2) % tileSize; x < w; x += tileSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = (h / 2) % tileSize; y < h; y += tileSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Explored chunks
    for (const ch of dimChunks) {
      const px = w / 2 + (ch.cx - centerCx) * tileSize - tileSize / 2;
      const py = h / 2 + (ch.cz - centerCz) * tileSize - tileSize / 2;
      if (px < -tileSize || px > w + tileSize || py < -tileSize || py > h + tileSize) continue;

      ctx.fillStyle = BIOME_COLORS[ch.biome] ?? '#1f3b4d';
      ctx.fillRect(px + 1, py + 1, tileSize - 2, tileSize - 2);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.22)';
      ctx.strokeRect(px + 0.5, py + 0.5, tileSize - 1, tileSize - 1);
    }

    // Waypoints in active dimension
    for (const wp of waypoints.filter((wp) => wp.dimension === player.dimension)) {
      const wcx = Math.floor(wp.x / 16);
      const wcz = Math.floor(wp.z / 16);
      const px = w / 2 + (wcx - centerCx) * tileSize;
      const py = h / 2 + (wcz - centerCz) * tileSize;
      if (px < 0 || px > w || py < 0 || py > h) continue;
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = wp.color;
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Player center marker
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#22d3ee';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }, [dimChunks, currentChunk.cx, currentChunk.cz, waypoints, player.dimension]);

  const handleExploreChunkRing = () => {
    const biomes = Object.keys(BIOME_COLORS);
    let next = [...chunks];
    let addedNow = 0;

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const cx = currentChunk.cx + dx;
        const cz = currentChunk.cz + dz;
        const biome = biomes[Math.abs(cx * 3 + cz * 5) % biomes.length];
        const avgY = 64 + (Math.abs(cx + cz) % 16);
        const res = addExploredChunkUnique(next, {
          cx,
          cz,
          dimension: player.dimension,
          biome,
          avgY,
          peakY: avgY + 8,
          exploredAt: new Date().toISOString(),
          structuresFound: 0,
        });
        if (res.added) {
          next = res.history;
          addedNow++;
        }
      }
    }

    onSetChunks(next);
    onNotify(
      addedNow > 0 ? 'Chunks Mapped' : 'Chunks Already Mapped',
      addedNow > 0
        ? `Added ${addedNow} unique chunks around (${currentChunk.cx}, ${currentChunk.cz}).`
        : 'All 9 surrounding chunks are already in Chunk History.',
      'info',
    );
  };

  const handleAddWaypoint = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wpName.trim()) return;
    const nextWp: Waypoint = {
      id: `wp-${Date.now()}`,
      name: wpName.trim(),
      dimension: player.dimension,
      x: Number(wpX) || player.x,
      y: Number(wpY) || player.y,
      z: Number(wpZ) || player.z,
      color: '#22d3ee',
      group: wpGroup,
      pinned: true,
    };
    onSetWaypoints([nextWp, ...waypoints]);
    onSelectWaypointId(nextWp.id);
    setWpName('');
    onNotify('Waypoint Created', `${nextWp.name} at ${nextWp.x}, ${nextWp.y}, ${nextWp.z}`, 'info');
  };

  const handleAddPortal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!portalName.trim()) return;
    const nextPortal: PortalNode = {
      id: `p-${Date.now()}`,
      name: portalName.trim(),
      dimension: portalDim,
      x: Number(portalX) || 0,
      y: Number(portalY) || 64,
      z: Number(portalZ) || 0,
    };
    const linked = autoLinkPortals([nextPortal, ...portals]);
    onSetPortals(linked);
    setPortalName('');
    onNotify('Portal Logged', `${nextPortal.name} (${nextPortal.dimension}) auto-checked for 8:1 link.`, 'info');
  };

  const handleSaveSnapshot = () => {
    const uniqueBiomes = Array.from(new Set(dimChunks.map((c) => c.biome)));
    const snap: WorldSnapshot = {
      id: `snap-${Date.now()}`,
      name: `${player.dimension} Snapshot (${currentChunk.cx}, ${currentChunk.cz})`,
      dimension: player.dimension,
      centerX: player.x,
      centerZ: player.z,
      radiusChunks: 4,
      chunkCount: dimChunks.length,
      biomes: uniqueBiomes,
      discoveriesCount: dimChunks.reduce((acc, c) => acc + c.structuresFound, 0),
      createdAt: new Date().toISOString(),
    };
    onSetSnapshots([snap, ...snapshots]);
    onNotify('World Snapshot Saved', `${snap.chunkCount} chunks captured in ${snap.dimension}.`, 'info');
  };

  const recentElevation = dimChunks.slice(0, 12);

  return (
    <div className="space-y-4">
      {/* Top Strip: Chunk Info + Biome + Waypoint Compass + Exploration Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" />
            Chunk &amp; Biome Info
          </div>
          <div className="text-sm font-mono font-semibold text-white tabular-nums">
            Chunk ({currentChunk.cx}, {currentChunk.cz})
          </div>
          <div className="text-xs text-slate-400">
            Region: <span className="font-mono text-slate-300">r.{Math.floor(currentChunk.cx / 32)}.{Math.floor(currentChunk.cz / 32)}.mca</span>
          </div>
          <div className="text-xs text-slate-300">
            Biome: <span className="text-cyan-300">{player.biome}</span> · {player.dimension}
          </div>
        </div>

        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            Waypoint Compass
          </div>
          {activeWaypoint && compassData ? (
            <>
              <div className="text-sm font-semibold text-white truncate">{activeWaypoint.name}</div>
              <div className="text-xs font-mono text-cyan-300 tabular-nums">
                {compassData.distance}m · {compassData.cardinal} ({compassData.bearingDeg}°)
              </div>
              <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                Target: {activeWaypoint.x}, {activeWaypoint.y}, {activeWaypoint.z}
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-400">Select a waypoint below.</div>
          )}
        </div>

        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <Skull className="w-3.5 h-3.5" />
            Last Death Location
          </div>
          {player.lastDeath ? (
            <>
              <div className="text-xs font-mono text-white tabular-nums">
                {player.lastDeath.dimension}: {player.lastDeath.x}, {player.lastDeath.y}, {player.lastDeath.z}
              </div>
              <div className="text-[11px] text-slate-400 truncate">{player.lastDeath.cause}</div>
              <button
                type="button"
                onClick={() => {
                  const d = player.lastDeath!;
                  const wp: Waypoint = {
                    id: `death-${Date.now()}`,
                    name: 'Death Recovery',
                    dimension: d.dimension,
                    x: d.x,
                    y: d.y,
                    z: d.z,
                    color: '#f43f5e',
                    group: 'Deaths',
                    pinned: true,
                  };
                  onSetWaypoints([wp, ...waypoints]);
                  onSelectWaypointId(wp.id);
                  onNotify('Death Waypoint Added', `Tracking death site at ${d.x}, ${d.y}, ${d.z}`, 'warning');
                }}
                className="text-[11px] text-cyan-300 hover:text-cyan-200 underline cursor-pointer"
              >
                Create Recovery Waypoint
              </button>
            </>
          ) : (
            <div className="text-xs text-slate-400">No deaths recorded.</div>
          )}
        </div>

        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-purple-300">
            Exploration Stats
          </div>
          <div className="text-xs text-slate-300 font-mono tabular-nums">
            Unique Chunks: <span className="text-white font-semibold">{chunks.length}</span>
          </div>
          <div className="text-xs text-slate-300 font-mono tabular-nums">
            Distance: <span className="text-white font-semibold">{sessionStats.distanceTravelled}m</span>
          </div>
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            Snapshots: {snapshots.length} saved
          </div>
        </div>
      </div>

      {/* Middle Section: Interactive World Map + Terrain Profiler + Waypoints */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* World Map + Movement Stepper + Terrain Profiler */}
        <div className="lg:col-span-2 rounded-xl bg-[#0F1621]/90 border border-slate-800 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              World Atlas &amp; Chunk History ({dimChunks.length} in {player.dimension})
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['Overworld', 'Nether', 'The End'] as DimensionId[]).map((dim) => (
                <button
                  key={dim}
                  type="button"
                  onClick={() => onMovePlayer(0, 0, dim)}
                  className={`px-2 py-1 rounded text-[11px] border cursor-pointer ${
                    player.dimension === dim
                      ? 'bg-cyan-950/60 border-cyan-400 text-cyan-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {dim}
                </button>
              ))}
              <button
                type="button"
                onClick={handleExploreChunkRing}
                className="px-2.5 py-1 rounded bg-purple-950/60 hover:bg-purple-900/60 border border-purple-400/50 text-[11px] font-medium text-purple-100 cursor-pointer"
              >
                Explore 3x3 Chunks
              </button>
              <button
                type="button"
                onClick={handleSaveSnapshot}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-200 flex items-center gap-1 cursor-pointer"
              >
                <Camera className="w-3 h-3" />
                Snapshot
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 space-y-2">
              <canvas
                ref={canvasRef}
                width={420}
                height={230}
                data-testid="world-map-canvas"
                className="w-full h-52 rounded-lg border border-slate-800"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onMovePlayer(0, -16)}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-mono text-slate-200 whitespace-nowrap cursor-pointer"
                  >
                    N (-Z)
                  </button>
                  <button
                    type="button"
                    onClick={() => onMovePlayer(16, 0)}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-mono text-slate-200 whitespace-nowrap cursor-pointer"
                  >
                    E (+X)
                  </button>
                  <button
                    type="button"
                    onClick={() => onMovePlayer(0, 16)}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-mono text-slate-200 whitespace-nowrap cursor-pointer"
                  >
                    S (+Z)
                  </button>
                  <button
                    type="button"
                    onClick={() => onMovePlayer(-16, 0)}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-mono text-slate-200 whitespace-nowrap cursor-pointer"
                  >
                    W (-X)
                  </button>
                </div>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums whitespace-nowrap">
                  {player.x}, {player.y}, {player.z}
                </span>
              </div>
            </div>

            {/* Terrain Elevation Profiler + Snapshots */}
            <div className="space-y-2.5">
              <div className="rounded-lg bg-[#141C29] border border-slate-800 p-2.5 space-y-1.5">
                <div className="text-[11px] font-semibold text-cyan-300 uppercase tracking-wider">
                  Terrain Elevation Profiler
                </div>
                <div className="flex items-end gap-1 h-20 pt-2">
                  {recentElevation.length === 0 ? (
                    <div className="text-[11px] text-slate-500">Explore chunks to sample elevation.</div>
                  ) : (
                    recentElevation.map((ch) => (
                      <div
                        key={ch.key}
                        title={`${ch.biome} (${ch.cx},${ch.cz}) Avg Y=${ch.avgY}`}
                        className="flex-1 bg-gradient-to-t from-cyan-500/40 to-purple-400/80 rounded-t"
                        style={{ height: `${Math.max(15, Math.min(100, (ch.avgY / 110) * 100))}%` }}
                      />
                    ))
                  )}
                </div>
                <div className="text-[10.5px] text-slate-400 font-mono">
                  Avg Y across recent {recentElevation.length} chunks
                </div>
              </div>

              <div className="rounded-lg bg-[#141C29] border border-slate-800 p-2.5 space-y-1.5 max-h-28 overflow-y-auto">
                <div className="text-[11px] font-semibold text-slate-300">World Snapshots</div>
                {snapshots.map((s) => (
                  <div key={s.id} className="text-[11px] text-slate-400 border-b border-slate-800/70 pb-1 last:border-0">
                    <div className="text-slate-200 font-medium truncate">{s.name}</div>
                    <div className="font-mono text-[10px]">
                      {s.chunkCount} chunks · {s.biomes.slice(0, 2).join(', ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Waypoints Manager */}
        <div className="rounded-xl bg-[#0F1621]/90 border border-slate-800 p-3.5 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5" />
            World Waypoints ({waypoints.length})
          </h3>

          <form onSubmit={handleAddWaypoint} className="space-y-2">
            <div className="flex gap-1.5">
              <input
                type="text"
                value={wpName}
                onChange={(e) => setWpName(e.target.value)}
                placeholder="New waypoint name..."
                aria-label="Waypoint name"
                className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded bg-cyan-950/70 border border-cyan-400/50 text-xs text-cyan-100 cursor-pointer flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              <input
                type="number"
                aria-label="Waypoint X"
                value={wpX}
                onChange={(e) => setWpX(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] font-mono text-slate-200"
              />
              <input
                type="number"
                aria-label="Waypoint Y"
                value={wpY}
                onChange={(e) => setWpY(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] font-mono text-slate-200"
              />
              <input
                type="number"
                aria-label="Waypoint Z"
                value={wpZ}
                onChange={(e) => setWpZ(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] font-mono text-slate-200"
              />
              <input
                type="text"
                aria-label="Waypoint group"
                value={wpGroup}
                onChange={(e) => setWpGroup(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200"
              />
            </div>
          </form>

          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {waypoints.map((wp) => {
              const active = wp.id === activeWaypoint?.id;
              return (
                <div
                  key={wp.id}
                  className={`rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2 ${
                    active ? 'bg-[#172334] border-cyan-400/60' : 'bg-[#131B27] border-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectWaypointId(wp.id)}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <div className="text-xs font-medium text-white truncate">{wp.name}</div>
                    <div className="text-[10.5px] font-mono text-slate-400 tabular-nums">
                      {wp.dimension} · {wp.x}, {wp.y}, {wp.z} · {wp.group}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetWaypoints(waypoints.filter((w) => w.id !== wp.id))}
                    aria-label={`Delete waypoint ${wp.name}`}
                    className="p-1 rounded text-slate-500 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Portal Network (8:1 Linker) + World Modules */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <div className="lg:col-span-2 rounded-xl bg-[#0F1621]/90 border border-slate-800 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5" />
              Portal Network (8:1 Overworld ↔ Nether Linker)
            </h3>
            <span className="text-[11px] font-mono text-cyan-300">
              Partner Estimate: {portalCalc.dimension} ({portalCalc.x}, {portalCalc.y}, {portalCalc.z})
            </span>
          </div>

          <form onSubmit={handleAddPortal} className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            <input
              type="text"
              value={portalName}
              onChange={(e) => setPortalName(e.target.value)}
              placeholder="Portal name..."
              aria-label="Portal name"
              className="col-span-2 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
            />
            <select
              aria-label="Portal dimension"
              value={portalDim}
              onChange={(e) => setPortalDim(e.target.value as 'Overworld' | 'Nether')}
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-200"
            >
              <option value="Overworld">Overworld</option>
              <option value="Nether">Nether</option>
            </select>
            <input
              type="number"
              aria-label="Portal X"
              value={portalX}
              onChange={(e) => setPortalX(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs font-mono text-white"
            />
            <input
              type="number"
              aria-label="Portal Z"
              value={portalZ}
              onChange={(e) => setPortalZ(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs font-mono text-white"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded bg-purple-950/60 hover:bg-purple-900/60 border border-purple-400/50 text-xs font-medium text-purple-100 cursor-pointer"
            >
              Log Portal
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {portals.map((p) => {
              const linked = portals.find((o) => o.id === p.linkedPortalId);
              const ideal = calculatePortalPartnerCoords(p.x, p.y, p.z, p.dimension);
              return (
                <div key={p.id} className="rounded-lg bg-[#131B27] border border-slate-800 p-2.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">{p.name}</span>
                    <span className="text-[11px] font-mono text-purple-300">{p.dimension}</span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                    XYZ: {p.x}, {p.y}, {p.z}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {linked ? (
                      <span className="text-emerald-400">Linked → {linked.name} ({linked.x}, {linked.z})</span>
                    ) : (
                      <span className="text-amber-300">Unlinked · Build {ideal.dimension} @ {ideal.x}, {ideal.z}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl bg-[#0F1621]/90 border border-slate-800 p-3 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
            World Modules
          </h3>
          {worldModules.map((mod) => (
            <ModuleCard
              key={mod.id}
              module={mod}
              allModules={modules}
              primaryColor={primaryColor}
              animationsEnabled={animationsEnabled}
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
