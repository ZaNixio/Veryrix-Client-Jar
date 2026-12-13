import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Download,
  MapPin,
  Plus,
  Radar,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ClientModule,
  DimensionId,
  DiscoveryEntry,
  EndShipStatus,
  PlayerState,
  StructureCategory,
  VerificationStatus,
} from '../types/client';
import {
  addDiscoveryUnique,
  filterAndSortDiscoveries,
  findNearestUnlootedElytra,
  parseAndMergeFinderImport,
  type FinderSortKey,
} from '../utils/finderLogic';
import { calculateCompassBearing } from '../utils/worldLogic';
import { ModuleCard } from './ModuleCard';

const STRUCTURE_CATEGORIES: StructureCategory[] = [
  'End Ship',
  'End City',
  'Ancient City',
  'Trial Chamber',
  'Woodland Mansion',
  'Ocean Monument',
  'Nether Fortress',
  'Bastion Remnant',
  'Stronghold',
  'Spawner',
  'Portal',
  'Village',
  'Buried Treasure',
  'Loot Cache',
];

const SHIP_STATUSES: EndShipStatus[] = [
  'Unknown',
  'Discovered',
  'Visited',
  'Looted',
  'Elytra Collected',
];

interface FinderTabProps {
  modules: ClientModule[];
  discoveries: DiscoveryEntry[];
  player: PlayerState;
  primaryColor: string;
  animationsEnabled: boolean;
  onToggleModule: (id: string) => void;
  onUpdateSetting: (moduleId: string, settingKey: string, value: number | string | boolean) => void;
  onUpdateKeybind: (moduleId: string, key: string) => void;
  onSetDiscoveries: (next: DiscoveryEntry[]) => void;
  onNotify: (title: string, message: string, kind?: 'info' | 'discovery' | 'warning' | 'combat') => void;
  onSelectWaypointTarget?: (name: string, dimension: DimensionId, x: number, y: number, z: number) => void;
}

export const FinderTab: React.FC<FinderTabProps> = ({
  modules,
  discoveries,
  player,
  primaryColor,
  animationsEnabled,
  onToggleModule,
  onUpdateSetting,
  onUpdateKeybind,
  onSetDiscoveries,
  onNotify,
  onSelectWaypointTarget,
}) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<StructureCategory | 'All'>('All');
  const [dimensionFilter, setDimensionFilter] = useState<DimensionId | 'All'>('All');
  const [verificationFilter, setVerificationFilter] = useState<VerificationStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<FinderSortKey>('distance');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mapScale, setMapScale] = useState(0.06);
  const [showLootDb, setShowLootDb] = useState(false);

  // Add Discovery Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<StructureCategory>('End Ship');
  const [newDimension, setNewDimension] = useState<DimensionId>('The End');
  const [newX, setNewX] = useState('1680');
  const [newY, setNewY] = useState('96');
  const [newZ, setNewZ] = useState('-820');
  const [newVerification, setNewVerification] = useState<VerificationStatus>('confirmed');
  const [newLoot, setNewLoot] = useState('Elytra, Enchanted Chest');
  const [formError, setFormError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const finderModules = modules.filter((m) => m.category === 'FINDER');

  const nearestElytra = useMemo(
    () =>
      findNearestUnlootedElytra(discoveries, {
        dimension: player.dimension,
        x: player.x,
        y: player.y,
        z: player.z,
      }),
    [discoveries, player.dimension, player.x, player.y, player.z],
  );

  const filtered = useMemo(
    () =>
      filterAndSortDiscoveries(discoveries, {
        query,
        category: categoryFilter,
        verification: verificationFilter,
        dimension: dimensionFilter,
        sortBy,
        playerPos: { dimension: player.dimension, x: player.x, y: player.y, z: player.z },
      }),
    [discoveries, query, categoryFilter, verificationFilter, dimensionFilter, sortBy, player],
  );

  const selectedEntry = useMemo(
    () => filtered.find((d) => d.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId],
  );

  // Draw Interactive Finder Map
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Background grid
    ctx.fillStyle = '#090E16';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    const gridStep = 32;
    for (let gx = (w / 2) % gridStep; gx < w; gx += gridStep) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = (h / 2) % gridStep; gy < h; gy += gridStep) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // Radar rings centered on player
    [60, 120, 180].forEach((r) => {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.stroke();
    });

    // Plot discoveries relative to player
    for (const item of filtered) {
      const sx = w / 2 + (item.x - player.x) * mapScale;
      const sy = h / 2 + (item.z - player.z) * mapScale;
      if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;

      const isSelected = selectedEntry?.id === item.id;
      const isEndShip = item.category === 'End Ship';
      const isAvailableElytra =
        isEndShip && item.shipStatus !== 'Looted' && item.shipStatus !== 'Elytra Collected';

      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, isSelected ? 7 : isEndShip ? 5.5 : 4.5, 0, Math.PI * 2);

      if (item.verification === 'predicted') {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
        ctx.fill();
        ctx.setLineDash([2, 2]);
        ctx.strokeStyle = '#f59e0b';
      } else if (isAvailableElytra) {
        ctx.fillStyle = '#22d3ee';
        ctx.fill();
        ctx.strokeStyle = '#cffafe';
      } else if (isEndShip) {
        ctx.fillStyle = '#475569';
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
      } else {
        ctx.fillStyle = '#a855f7';
        ctx.fill();
        ctx.strokeStyle = '#e9d5ff';
      }
      ctx.lineWidth = isSelected ? 2.2 : 1.2;
      ctx.stroke();
      ctx.restore();

      if (isSelected || isAvailableElytra) {
        const label = item.name.slice(0, 18);
        ctx.fillStyle = isSelected ? '#ffffff' : '#94a3b8';
        ctx.font = '10px "JetBrains Mono", monospace';
        if (sx > w - 120) {
          ctx.textAlign = 'right';
          ctx.fillText(label, sx - 9, sy + 3);
        } else {
          ctx.textAlign = 'left';
          ctx.fillText(label, sx + 9, sy + 3);
        }
      }
    }

    // Player marker at center
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#10b981';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }, [filtered, mapScale, player.x, player.z, selectedEntry]);

  const handleMapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const clickY = ((e.clientY - rect.top) / rect.height) * canvas.height;

    let closest: { id: string; dist: number } | null = null;
    for (const item of filtered) {
      const sx = canvas.width / 2 + (item.x - player.x) * mapScale;
      const sy = canvas.height / 2 + (item.z - player.z) * mapScale;
      const d = Math.hypot(sx - clickX, sy - clickY);
      if (d < 16 && (!closest || d < closest.dist)) {
        closest = { id: item.id, dist: d };
      }
    }
    if (closest) setSelectedId(closest.id);
  };

  const handleScanLocalArea = () => {
    const offsetX = Math.round((Math.random() - 0.5) * 900);
    const offsetZ = Math.round((Math.random() - 0.5) * 900);
    const isEnd = player.dimension === 'The End';
    const candidate: DiscoveryEntry = {
      id: `scan-${Date.now()}`,
      name: isEnd ? `Scanned End Ship #${discoveries.length + 1}` : `Local ${player.biome} Structure`,
      category: isEnd ? 'End Ship' : player.dimension === 'Nether' ? 'Bastion Remnant' : 'Trial Chamber',
      dimension: player.dimension,
      x: player.x + offsetX,
      y: isEnd ? 98 : 34,
      z: player.z + offsetZ,
      verification: 'confirmed',
      shipStatus: isEnd ? 'Discovered' : undefined,
      hasElytra: isEnd,
      lootSummary: isEnd ? ['Elytra (Unclaimed)', 'Shulker Guarded Chests'] : ['Vault / Spawner Cluster'],
      discoveredAt: new Date().toISOString(),
      source: 'Loaded Chunk Scanner',
    };

    const res = addDiscoveryUnique(discoveries, candidate, 24);
    if (!res.added) {
      onNotify('Duplicate Prevented', `Already logged near ${res.duplicateOf?.name}.`, 'warning');
      return;
    }
    onSetDiscoveries(res.entries);
    setSelectedId(candidate.id);
    onNotify('Confirmed Discovery', `${candidate.name} at ${candidate.x}, ${candidate.y}, ${candidate.z}`, 'discovery');
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const x = Number(newX);
    const y = Number(newY);
    const z = Number(newZ);
    if (!newName.trim()) {
      setFormError('Structure name is required.');
      return;
    }
    if ([x, y, z].some(Number.isNaN)) {
      setFormError('Coordinates must be valid numbers.');
      return;
    }

    const candidate: DiscoveryEntry = {
      id: `disc-${Date.now()}`,
      name: newName.trim(),
      category: newCategory,
      dimension: newDimension,
      x: Math.round(x),
      y: Math.round(y),
      z: Math.round(z),
      verification: newVerification,
      shipStatus: newCategory === 'End Ship' ? 'Discovered' : undefined,
      hasElytra: newCategory === 'End Ship',
      lootSummary: newLoot
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      discoveredAt: new Date().toISOString(),
      source: newVerification === 'confirmed' ? 'Manual Confirmed Log' : 'Client Prediction',
    };

    const res = addDiscoveryUnique(discoveries, candidate, 24);
    if (!res.added) {
      setFormError(
        `Duplicate prevented: "${res.duplicateOf?.name}" already exists within 24 blocks (${res.duplicateOf?.x}, ${res.duplicateOf?.z}).`,
      );
      return;
    }

    onSetDiscoveries(res.entries);
    setSelectedId(candidate.id);
    setNewName('');
    setShowAddForm(false);
    onNotify('Discovery Saved', `${candidate.name} (${candidate.verification})`, 'discovery');
  };

  const handleShipStatusChange = (id: string, status: EndShipStatus) => {
    const next = discoveries.map((d) =>
      d.id === id
        ? {
            ...d,
            shipStatus: status,
            hasElytra: status !== 'Looted' && status !== 'Elytra Collected',
          }
        : d,
    );
    onSetDiscoveries(next);
    onNotify('Ship Status Updated', `Marked as ${status}.`, 'info');
  };

  const handleDelete = (id: string, name: string) => {
    onSetDiscoveries(discoveries.filter((d) => d.id !== id));
    onNotify('Entry Removed', `Removed ${name} from local database.`, 'info');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), discoveries }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `veiryx-finder-db-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Database Exported', `Exported ${discoveries.length} discoveries to JSON.`, 'info');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const res = parseAndMergeFinderImport(discoveries, text);
      if (res.error) {
        onNotify('Import Failed', res.error, 'warning');
      } else {
        onSetDiscoveries(res.entries);
        onNotify(
          'JSON Imported',
          `Added ${res.addedCount} new discoveries (${res.skippedDuplicates} duplicates skipped).`,
          'discovery',
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const nearestBearing = nearestElytra
    ? calculateCompassBearing(player.x, player.z, nearestElytra.entry.x, nearestElytra.entry.z, player.yaw)
    : null;

  return (
    <div className="space-y-4">
      {/* Top Row: Nearest Elytra + Quick Actions + Modules */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl bg-[#101824]/95 border border-cyan-500/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              Nearest Unlooted Elytra
            </div>
            {nearestElytra ? (
              <>
                <div className="text-base font-semibold text-white flex items-center gap-2 flex-wrap">
                  <span>{nearestElytra.entry.name}</span>
                  <span className="text-xs font-mono text-cyan-300 tabular-nums">
                    {nearestElytra.distance}m away ({nearestBearing?.cardinal})
                  </span>
                </div>
                <div className="text-xs text-slate-400 font-mono tabular-nums">
                  XYZ: {nearestElytra.entry.x}, {nearestElytra.entry.y}, {nearestElytra.entry.z} · Status:{' '}
                  <span className="text-slate-200">{nearestElytra.entry.shipStatus ?? 'Discovered'}</span> ·{' '}
                  <span className={nearestElytra.entry.verification === 'confirmed' ? 'text-emerald-400' : 'text-amber-300'}>
                    {nearestElytra.entry.verification === 'confirmed' ? 'CONFIRMED' : 'PREDICTED'}
                  </span>
                </div>
              </>
            ) : (
              <div className="text-sm text-slate-400">
                No unlooted End Ships in database. Scan chunks or log a new End Ship.
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {nearestElytra && (
              <>
                <button
                  type="button"
                  onClick={() => handleShipStatusChange(nearestElytra.entry.id, 'Elytra Collected')}
                  className="px-3 py-1.5 rounded-lg bg-cyan-950/70 hover:bg-cyan-900/70 border border-cyan-400/50 text-xs font-medium text-cyan-100 cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark Collected
                </button>
                {onSelectWaypointTarget && (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectWaypointTarget(
                        nearestElytra.entry.name,
                        nearestElytra.entry.dimension,
                        nearestElytra.entry.x,
                        nearestElytra.entry.y,
                        nearestElytra.entry.z,
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600/60 text-xs font-medium text-slate-200 cursor-pointer"
                  >
                    Set Compass
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              onClick={handleScanLocalArea}
              className="px-3 py-1.5 rounded-lg bg-purple-950/60 hover:bg-purple-900/60 border border-purple-400/50 text-xs font-medium text-purple-100 cursor-pointer flex items-center gap-1.5"
            >
              <Radar className="w-3.5 h-3.5" />
              Scan Loaded Chunks
            </button>
          </div>
        </div>

        {/* Finder Controls & Import/Export */}
        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Database Tools
            </span>
            <button
              type="button"
              onClick={() => setShowLootDb((v) => !v)}
              className={`px-2 py-0.5 rounded text-[11px] font-mono border cursor-pointer ${
                showLootDb
                  ? 'bg-purple-950/70 border-purple-400/60 text-purple-200'
                  : 'bg-slate-800 border-slate-700 text-slate-300'
              }`}
            >
              {showLootDb ? 'Structures View' : 'Loot DB'}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="px-2.5 py-2 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-400/50 text-xs font-medium text-cyan-100 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Log
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="px-2.5 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
        </div>
      </div>

      {/* Log New Discovery Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-xl bg-[#121A26] border border-cyan-500/35 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Log Structure or Loot Discovery (Auto-Deduplicated)
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            <input
              type="text"
              placeholder="Discovery name..."
              aria-label="Discovery name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="lg:col-span-2 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
            />
            <select
              aria-label="Structure Category"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as StructureCategory)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              {STRUCTURE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              aria-label="Dimension"
              value={newDimension}
              onChange={(e) => setNewDimension(e.target.value as DimensionId)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              <option value="Overworld">Overworld</option>
              <option value="Nether">Nether</option>
              <option value="The End">The End</option>
            </select>
            <select
              aria-label="Verification status"
              value={newVerification}
              onChange={(e) => setNewVerification(e.target.value as VerificationStatus)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              <option value="confirmed">Confirmed (Observed)</option>
              <option value="predicted">Predicted (Unverified)</option>
            </select>
            <div className="grid grid-cols-3 gap-1">
              <input
                type="number"
                aria-label="X coordinate"
                value={newX}
                onChange={(e) => setNewX(e.target.value)}
                placeholder="X"
                className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs font-mono text-white"
              />
              <input
                type="number"
                aria-label="Y coordinate"
                value={newY}
                onChange={(e) => setNewY(e.target.value)}
                placeholder="Y"
                className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs font-mono text-white"
              />
              <input
                type="number"
                aria-label="Z coordinate"
                value={newZ}
                onChange={(e) => setNewZ(e.target.value)}
                placeholder="Z"
                className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              placeholder="Loot notes (comma-separated, e.g. Elytra, Dragon Head, Swift Sneak III)"
              aria-label="Loot summary"
              value={newLoot}
              onChange={(e) => setNewLoot(e.target.value)}
              className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400 text-xs font-semibold text-cyan-100 cursor-pointer"
            >
              Save Unique Entry
            </button>
          </div>
          {formError && <p className="text-xs text-amber-300">{formError}</p>}
        </form>
      )}

      {/* Main Split: Searchable/Sortable Database + Interactive Finder Map */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* Left 2 Columns: Filter Bar & Discovery Table */}
        <div className="lg:col-span-2 rounded-xl bg-[#0F1621]/90 border border-slate-800 p-3.5 space-y-3">
          <div className="space-y-2">
            <div className="relative w-full">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, coords, loot, or <1500..."
                aria-label="Search discoveries"
                className="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <select
                aria-label="Filter category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as StructureCategory | 'All')}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="All">All Categories</option>
                {STRUCTURE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter dimension"
                value={dimensionFilter}
                onChange={(e) => setDimensionFilter(e.target.value as DimensionId | 'All')}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="All">All Dimensions</option>
                <option value="Overworld">Overworld</option>
                <option value="Nether">Nether</option>
                <option value="The End">The End</option>
              </select>

              <select
                aria-label="Filter verification"
                value={verificationFilter}
                onChange={(e) => setVerificationFilter(e.target.value as VerificationStatus | 'all')}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="all">Confirmed + Predicted</option>
                <option value="confirmed">Confirmed Only</option>
                <option value="predicted">Predicted Only</option>
              </select>

              <select
                aria-label="Sort discoveries"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as FinderSortKey)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-cyan-200"
              >
                <option value="distance">Sort: Nearest</option>
                <option value="newest">Sort: Newest</option>
                <option value="category">Sort: Category</option>
                <option value="name">Sort: Name</option>
              </select>
            </div>
          </div>

          {/* Discovery List or Aggregated Loot Database */}
          <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
            {showLootDb ? (
              filtered
                .filter((d) => d.lootSummary && d.lootSummary.length > 0)
                .flatMap((d) =>
                  (d.lootSummary ?? []).map((lootItem, idx) => ({
                    key: `${d.id}-${idx}`,
                    lootItem,
                    entry: d,
                  })),
                )
                .map(({ key, lootItem, entry }) => (
                  <div
                    key={key}
                    className="rounded-lg border border-slate-800 bg-[#131B27] px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-cyan-200 truncate">{lootItem}</div>
                      <div className="text-[11px] font-mono text-slate-400 truncate">
                        {entry.name} · {entry.dimension} ({entry.x}, {entry.y}, {entry.z}) · {entry.distance}m
                      </div>
                    </div>
                    {onSelectWaypointTarget && (
                      <button
                        type="button"
                        onClick={() =>
                          onSelectWaypointTarget(entry.name, entry.dimension, entry.x, entry.y, entry.z)
                        }
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-cyan-300 shrink-0 cursor-pointer"
                      >
                        Track
                      </button>
                    )}
                  </div>
                ))
            ) : filtered.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No matching discoveries found. Adjust filters or log a new structure.
              </div>
            ) : (
              filtered.map((item) => {
                const isSelected = selectedEntry?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`rounded-lg border px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? 'bg-[#172334] border-cyan-400/60'
                        : 'bg-[#131B27] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className="text-left min-w-0 flex-1 space-y-0.5 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-slate-100">{item.name}</span>
                        <span className="text-[11px] text-slate-400">
                          {item.category} · {item.dimension}
                        </span>
                        <span
                          className={`text-[10px] font-mono font-semibold ${
                            item.verification === 'confirmed' ? 'text-emerald-400' : 'text-amber-300'
                          }`}
                        >
                          {item.verification === 'confirmed' ? 'CONFIRMED' : 'PREDICTED'}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                        XYZ: {item.x}, {item.y}, {item.z} · {item.distance}m
                        {item.lootSummary && item.lootSummary.length > 0 && (
                          <span className="text-slate-300 font-sans"> · Loot: {item.lootSummary.join(', ')}</span>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.category === 'End Ship' && (
                        <select
                          aria-label={`Ship status for ${item.name}`}
                          value={item.shipStatus ?? 'Discovered'}
                          onChange={(e) => handleShipStatusChange(item.id, e.target.value as EndShipStatus)}
                          className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-cyan-200"
                        >
                          {SHIP_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      )}
                      {onSelectWaypointTarget && (
                        <button
                          type="button"
                          onClick={() =>
                            onSelectWaypointTarget(item.name, item.dimension, item.x, item.y, item.z)
                          }
                          aria-label={`Track ${item.name} on compass`}
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                          title="Track on Compass"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id, item.name)}
                        aria-label={`Delete ${item.name}`}
                        className="p-1.5 rounded bg-slate-800 hover:bg-rose-950/70 text-slate-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Interactive Finder Map + Selected Inspector + Modules */}
        <div className="space-y-3">
          <div className="rounded-xl bg-[#0F1621]/90 border border-slate-800 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Interactive Finder Map
              </span>
              <div className="flex items-center gap-1 text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => setMapScale((s) => Math.max(0.015, Number((s * 0.7).toFixed(4))))}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  -
                </button>
                <button
                  type="button"
                  onClick={() => setMapScale((s) => Math.min(0.25, Number((s * 1.4).toFixed(4))))}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <canvas
              ref={canvasRef}
              width={360}
              height={220}
              data-testid="finder-map-canvas"
              onClick={handleMapClick}
              className="w-full h-44 rounded-lg border border-slate-800 cursor-crosshair"
            />

            <div className="flex items-center justify-between text-[10.5px] text-slate-400">
              <span>Green: Player · Cyan: Unlooted Ship</span>
              <span>Amber Dashed: Predicted</span>
            </div>

            {selectedEntry && (
              <div className="pt-2 border-t border-slate-800 text-xs space-y-1">
                <div className="font-semibold text-white">{selectedEntry.name}</div>
                <div className="text-[11px] text-slate-400">
                  Source: <span className="text-slate-200">{selectedEntry.source}</span>
                </div>
                {selectedEntry.notes && (
                  <div className="text-[11px] text-slate-400">{selectedEntry.notes}</div>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#0F1621]/90 border border-slate-800 p-3 space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Finder Modules
            </h3>
            {finderModules.map((mod) => (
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
    </div>
  );
};
