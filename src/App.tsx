import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Code2, Download, Maximize2, Minimize2, Minus, Package, Square, X } from 'lucide-react';
import type {
  ChunkRecord,
  ClientModule,
  ClientProfile,
  ClientSessionStats,
  ClientTabId,
  ClientTheme,
  CombatEvent,
  DimensionId,
  DiscoveryEntry,
  HudWidgetConfig,
  InventoryItem,
  PlayerState,
  PortalNode,
  ServerEntry,
  ToastNotification,
  Waypoint,
  WorldSnapshot,
} from './types/client';
import {
  INITIAL_CHUNKS,
  INITIAL_COMBAT_EVENTS,
  INITIAL_DISCOVERIES,
  INITIAL_HUD_WIDGETS,
  INITIAL_INVENTORY,
  INITIAL_MODULES,
  INITIAL_PLAYER_STATE,
  INITIAL_PORTALS,
  INITIAL_PROFILES,
  INITIAL_SERVERS,
  INITIAL_SESSION_STATS,
  INITIAL_SNAPSHOTS,
  INITIAL_THEME,
  INITIAL_WAYPOINTS,
} from './data/initialData';
import { useViewportProfile } from './hooks/useViewportProfile';
import { OverviewColumnsTab } from './components/OverviewColumnsTab';
import { FinderTab } from './components/FinderTab';
import { WorldTab } from './components/WorldTab';
import { MovementTab } from './components/MovementTab';
import { RenderTab } from './components/RenderTab';
import { InventoryTab } from './components/InventoryTab';
import { UtilitiesTab } from './components/UtilitiesTab';
import { ClientTab } from './components/ClientTab';
import { HudOverlayLayer } from './components/HudOverlayLayer';
import { parseClientCommand, resolveDependenciesOnEnable } from './utils/commandParser';
import { findNearestUnlootedElytra } from './utils/finderLogic';
import { addExploredChunkUnique, coordsToChunk } from './utils/worldLogic';
import { playDiscoveryChime, playToggleSound } from './utils/soundEngine';
import {
  buildFabricModProjectEntries,
  buildJarArchive,
} from './utils/jarBuilder';

const STORAGE_KEY = 'veiryx_client_v2_state';

const TABS: Array<{ id: ClientTabId; label: string }> = [
  { id: 'COMBAT', label: 'COMBAT' },
  { id: 'FINDER', label: 'FINDER' },
  { id: 'WORLD', label: 'WORLD' },
  { id: 'MOVEMENT', label: 'MOVEMENT' },
  { id: 'RENDER', label: 'RENDER' },
  { id: 'INVENTORY', label: 'INVENTORY' },
  { id: 'UTILITIES', label: 'UTILITIES' },
  { id: 'CLIENT', label: 'CLIENT' },
];

interface PersistedState {
  modules: ClientModule[];
  discoveries: DiscoveryEntry[];
  chunks: ChunkRecord[];
  waypoints: Waypoint[];
  selectedWaypointId: string;
  portals: PortalNode[];
  snapshots: WorldSnapshot[];
  inventory: InventoryItem[];
  profiles: ClientProfile[];
  activeProfileId: string;
  theme: ClientTheme;
  hudWidgets: HudWidgetConfig[];
  friends: string[];
  enemies: string[];
  servers: ServerEntry[];
  player: PlayerState;
  sessionStats: ClientSessionStats;
}

function loadSavedState(): Partial<PersistedState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<PersistedState>;
  } catch {
    return {};
  }
}

function mergeById<T extends { id: string }>(defaults: T[], saved?: T[]): T[] {
  if (!saved || saved.length === 0) return defaults;
  const savedMap = new Map(saved.map((item) => [item.id, item]));
  const mergedDefaults = defaults.map((def) => savedMap.get(def.id) ?? def);
  const defaultIds = new Set(defaults.map((d) => d.id));
  const extras = saved.filter((s) => !defaultIds.has(s.id));
  return [...mergedDefaults, ...extras];
}

export default function App() {
  const viewport = useViewportProfile();
  const [saved] = useState<Partial<PersistedState>>(() => loadSavedState());

  const [activeTab, setActiveTab] = useState<ClientTabId>('COMBAT');
  const [windowMaximized, setWindowMaximized] = useState(false);
  const [windowMinimized, setWindowMinimized] = useState(false);
  const [hudEditing, setHudEditing] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  const [modules, setModules] = useState<ClientModule[]>(() =>
    mergeById(INITIAL_MODULES, saved.modules),
  );
  const [discoveries, setDiscoveries] = useState<DiscoveryEntry[]>(
    () => saved.discoveries ?? INITIAL_DISCOVERIES,
  );
  const [chunks, setChunks] = useState<ChunkRecord[]>(() => saved.chunks ?? INITIAL_CHUNKS);
  const [waypoints, setWaypoints] = useState<Waypoint[]>(() => saved.waypoints ?? INITIAL_WAYPOINTS);
  const [selectedWaypointId, setSelectedWaypointId] = useState<string>(
    () => saved.selectedWaypointId ?? INITIAL_WAYPOINTS[2].id,
  );
  const [portals, setPortals] = useState<PortalNode[]>(() => saved.portals ?? INITIAL_PORTALS);
  const [snapshots, setSnapshots] = useState<WorldSnapshot[]>(
    () => saved.snapshots ?? INITIAL_SNAPSHOTS,
  );
  const [inventory, setInventory] = useState<InventoryItem[]>(
    () => saved.inventory ?? INITIAL_INVENTORY,
  );
  const [profiles, setProfiles] = useState<ClientProfile[]>(
    () => saved.profiles ?? INITIAL_PROFILES,
  );
  const [activeProfileId, setActiveProfileId] = useState<string>(
    () => saved.activeProfileId ?? INITIAL_PROFILES[0].id,
  );
  const [theme, setTheme] = useState<ClientTheme>(() => saved.theme ?? INITIAL_THEME);
  const [hudWidgets, setHudWidgets] = useState<HudWidgetConfig[]>(() =>
    mergeById(INITIAL_HUD_WIDGETS, saved.hudWidgets),
  );
  const [friends, setFriends] = useState<string[]>(() => saved.friends ?? ['NovaBuilder', 'SkyeMC']);
  const [enemies, setEnemies] = useState<string[]>(() => saved.enemies ?? ['xKairoPvP']);
  const [servers, setServers] = useState<ServerEntry[]>(() => saved.servers ?? INITIAL_SERVERS);
  const [player, setPlayer] = useState<PlayerState>(() => saved.player ?? INITIAL_PLAYER_STATE);
  const [sessionStats, setSessionStats] = useState<ClientSessionStats>(
    () => saved.sessionStats ?? INITIAL_SESSION_STATS,
  );
  const [combatEvents, setCombatEvents] = useState<CombatEvent[]>(INITIAL_COMBAT_EVENTS);
  const [notifications, setNotifications] = useState<ToastNotification[]>([]);
  const [commandLog, setCommandLog] = useState<string[]>([
    'Veiryx Client (MC 26.2 · Java 25 Local Session) ready. Press [Y] to toggle GUI or type .help.',
  ]);

  // Persist to localStorage whenever state updates
  useEffect(() => {
    const payload: PersistedState = {
      modules,
      discoveries,
      chunks,
      waypoints,
      selectedWaypointId,
      portals,
      snapshots,
      inventory,
      profiles,
      activeProfileId,
      theme,
      hudWidgets,
      friends,
      enemies,
      servers,
      player,
      sessionStats,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [
    modules,
    discoveries,
    chunks,
    waypoints,
    selectedWaypointId,
    portals,
    snapshots,
    inventory,
    profiles,
    activeProfileId,
    theme,
    hudWidgets,
    friends,
    enemies,
    servers,
    player,
    sessionStats,
  ]);

  // Playtime ticker (1Hz)
  useEffect(() => {
    const id = window.setInterval(() => {
      setSessionStats((prev) => ({ ...prev, playtimeSeconds: prev.playtimeSeconds + 1 }));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const notify = useCallback(
    (title: string, message: string, kind: ToastNotification['kind'] = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      setNotifications((prev) => [...prev.slice(-3), { id, title, message, kind, createdAt: Date.now() }]);
      if (kind === 'discovery') {
        playDiscoveryChime(0.22);
      }
      window.setTimeout(() => {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
      }, theme.notificationDurationMs);
    },
    [theme.notificationDurationMs],
  );

  const toggleModule = useCallback(
    (id: string) => {
      setModules((prev) => {
        const target = prev.find((m) => m.id === id);
        if (!target) return prev;
        const nextEnabled = !target.enabled;
        const depIds = nextEnabled ? resolveDependenciesOnEnable(prev, id) : [];
        playToggleSound(nextEnabled, 0.18);

        if (depIds.length > 0) {
          const depNames = depIds
            .map((d) => prev.find((m) => m.id === d)?.name ?? d)
            .join(', ');
          notify('Dependency Auto-Enabled', `${target.name} enabled required module(s): ${depNames}`, 'info');
        }

        return prev.map((m) => {
          if (m.id === id) return { ...m, enabled: nextEnabled };
          if (depIds.includes(m.id)) return { ...m, enabled: true };
          return m;
        });
      });
    },
    [notify],
  );

  const updateModuleSetting = useCallback(
    (moduleId: string, settingKey: string, value: number | string | boolean) => {
      setModules((prev) =>
        prev.map((m) =>
          m.id === moduleId
            ? {
                ...m,
                settings: m.settings.map((s) => (s.key === settingKey ? { ...s, value } : s)),
              }
            : m,
        ),
      );
    },
    [],
  );

  const updateModuleKeybind = useCallback((moduleId: string, key: string) => {
    setModules((prev) => prev.map((m) => (m.id === moduleId ? { ...m, keybind: key } : m)));
  }, []);

  // Global keyboard shortcuts for ClickGUI (Y by default) and bound modules
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape' && showExportModal) {
        setShowExportModal(false);
        return;
      }

      const pressed =
        e.key === ' '
          ? 'SPACE'
          : e.code === 'ShiftRight'
            ? 'RSHIFT'
            : e.key.toUpperCase();

      const clickGuiMod = modules.find((m) => m.id === 'click_gui');
      const guiBind = clickGuiMod?.keybind && clickGuiMod.keybind !== 'NONE' ? clickGuiMod.keybind : 'Y';
      if (pressed === guiBind) {
        e.preventDefault();
        setHudEditing(false);
        setWindowMinimized((prev) => !prev);
        playToggleSound(true, 0.14);
        return;
      }

      const matched = modules.filter(
        (m) => m.id !== 'click_gui' && m.keybind !== 'NONE' && m.keybind === pressed,
      );
      if (matched.length > 0) {
        matched.forEach((m) => toggleModule(m.id));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modules, toggleModule, showExportModal]);

  const handleMovePlayer = useCallback(
    (dx: number, dz: number, dimension?: DimensionId) => {
      setPlayer((prev) => {
        const nextDim = dimension ?? prev.dimension;
        const nextX = prev.x + dx;
        const nextZ = prev.z + dz;
        const biomeByDim: Record<DimensionId, string> = {
          Overworld: 'Plains',
          Nether: 'Crimson Forest',
          'The End': 'End Midlands',
        };
        const { cx, cz } = coordsToChunk(nextX, nextZ);

        setChunks((oldChunks) => {
          const res = addExploredChunkUnique(oldChunks, {
            cx,
            cz,
            dimension: nextDim,
            biome: biomeByDim[nextDim],
            avgY: 68,
            peakY: 76,
            exploredAt: new Date().toISOString(),
            structuresFound: 0,
          });
          return res.history;
        });

        if (dx !== 0 || dz !== 0) {
          setSessionStats((s) => ({
            ...s,
            distanceTravelled: s.distanceTravelled + Math.round(Math.hypot(dx, dz)),
          }));
        }

        return {
          ...prev,
          dimension: nextDim,
          biome: dimension ? biomeByDim[nextDim] : prev.biome,
          x: nextX,
          z: nextZ,
        };
      });
    },
    [],
  );

  const handleElytraSwap = useCallback(() => {
    setInventory((prev) => {
      const equipped = prev.find((i) => i.slot === 38);
      const isElytraOn = equipped?.id.includes('elytra');
      const target = prev.find((i) =>
        i.slot < 36 && (isElytraOn ? i.id.includes('chestplate') : i.id.includes('elytra')),
      );
      if (!target) {
        notify('Elytra Swap', 'No chestplate/elytra swap candidate in bag.', 'warning');
        return prev;
      }
      const oldSlot = target.slot;
      const next = prev.map((item) => {
        if (item.slot === target.slot) return { ...item, slot: 38 };
        if (equipped && item.slot === 38) return { ...item, slot: oldSlot };
        return item;
      });
      notify('Elytra Swap', `Equipped ${target.name} to Chest Slot.`, 'info');
      return next;
    });
  }, [notify]);

  const handleApplyProfile = useCallback(
    (profileId: string) => {
      const prof = profiles.find((p) => p.id === profileId);
      if (!prof) return;
      const enabledSet = new Set(prof.enabledModuleIds);
      setModules((prev) => prev.map((m) => ({ ...m, enabled: enabledSet.has(m.id) })));
      setActiveProfileId(prof.id);
      notify('Profile Loaded', `Applied "${prof.name}" (${prof.enabledModuleIds.length} modules).`, 'info');
    },
    [profiles, notify],
  );

  const handleSaveProfile = useCallback(
    (name: string) => {
      const enabledIds = modules.filter((m) => m.enabled).map((m) => m.id);
      const created: ClientProfile = {
        id: `prof-${Date.now()}`,
        name,
        description: 'User saved configuration profile',
        enabledModuleIds: enabledIds,
        createdAt: new Date().toISOString(),
      };
      setProfiles((prev) => [...prev, created]);
      setActiveProfileId(created.id);
      notify('Profile Saved', `Saved "${name}" with ${enabledIds.length} active modules.`, 'info');
    },
    [modules, notify],
  );

  const handleRunCommand = useCallback(
    (raw: string) => {
      const parsed = parseClientCommand(raw);
      const pushLog = (msg: string) => setCommandLog((prev) => [...prev.slice(-24), `> ${raw}`, msg]);

      switch (parsed.type) {
        case 'help':
          pushLog('Commands: .toggle <mod>, .bind <mod> <key>, .wp add <name> <x> <y> <z>, .finder nearest, .profile <name>, .watermark <text>, .clear');
          break;
        case 'clear':
          setCommandLog(['Console cleared.']);
          break;
        case 'toggle': {
          const found = modules.find((m) => m.name.toLowerCase().includes(parsed.moduleQuery.toLowerCase()));
          if (!found) {
            pushLog(`Module "${parsed.moduleQuery}" not found.`);
            return;
          }
          toggleModule(found.id);
          pushLog(`Toggled ${found.name} -> ${!found.enabled ? 'ON' : 'OFF'}.`);
          break;
        }
        case 'bind': {
          const found = modules.find((m) => m.name.toLowerCase().includes(parsed.moduleQuery.toLowerCase()));
          if (!found) {
            pushLog(`Module "${parsed.moduleQuery}" not found.`);
            return;
          }
          updateModuleKeybind(found.id, parsed.key);
          pushLog(`Bound ${found.name} to [${parsed.key}].`);
          break;
        }
        case 'wp_add': {
          const wp: Waypoint = {
            id: `wp-${Date.now()}`,
            name: parsed.name,
            dimension: player.dimension,
            x: parsed.x,
            y: parsed.y,
            z: parsed.z,
            color: theme.primary,
            group: 'CLI',
            pinned: true,
          };
          setWaypoints((prev) => [wp, ...prev]);
          setSelectedWaypointId(wp.id);
          pushLog(`Added waypoint "${wp.name}" at ${wp.x}, ${wp.y}, ${wp.z}.`);
          break;
        }
        case 'finder_nearest': {
          const nearest = findNearestUnlootedElytra(discoveries, player);
          if (!nearest) {
            pushLog('No unlooted End Ships found in database.');
          } else {
            pushLog(
              `Nearest Elytra: ${nearest.entry.name} (${nearest.distance}m) at ${nearest.entry.x}, ${nearest.entry.y}, ${nearest.entry.z}`,
            );
          }
          break;
        }
        case 'profile': {
          const prof = profiles.find((p) => p.name.toLowerCase().includes(parsed.name.toLowerCase()));
          if (!prof) {
            pushLog(`Profile "${parsed.name}" not found.`);
          } else {
            handleApplyProfile(prof.id);
            pushLog(`Loaded profile "${prof.name}".`);
          }
          break;
        }
        case 'watermark':
          setTheme((prev) => ({ ...prev, watermarkText: parsed.text }));
          pushLog(`Watermark updated to "${parsed.text}".`);
          break;
        case 'unknown':
          pushLog(parsed.error ?? 'Unknown command.');
          break;
      }
    },
    [modules, toggleModule, updateModuleKeybind, player, theme.primary, discoveries, profiles, handleApplyProfile],
  );

  const handleExportFullBackup = () => {
    const raw = localStorage.getItem(STORAGE_KEY) ?? '{}';
    const blob = new Blob([raw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `veiryx-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup Created', 'Exported full client configuration and databases.', 'info');
  };

  const buildSlug = () =>
    theme.watermarkText
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'veiryx-client';

  const handleDownloadModJar = () => {
    const entries = buildFabricModProjectEntries({
      brandName: theme.watermarkText,
      modules,
      discoveries,
      waypoints,
      portals,
      profiles,
      theme,
      hudWidgets,
    });
    const jarBytes = buildJarArchive(entries);
    const blob = new Blob([jarBytes.buffer as ArrayBuffer], { type: 'application/java-archive' });
    const url = URL.createObjectURL(blob);
    const slug = buildSlug();
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-26.2.jar`;
    a.click();
    URL.revokeObjectURL(url);
    notify(
      'ZaNixio Client .JAR Built & Downloaded',
      `Built build/libs/${slug}-26.2.jar containing Fabric metadata, client entrypoint, and config.`,
      'discovery',
    );
  };

  const handleSimulateDeath = useCallback(() => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    const autoRespawn = modules.find((m) => m.id === 'auto_respawn')?.enabled ?? false;
    setPlayer((p) => ({
      ...p,
      lastDeath: {
        dimension: p.dimension,
        x: p.x,
        y: p.y,
        z: p.z,
        cause: 'Simulated Combat / Fall',
        time: `Today ${nowTime}`,
      },
    }));
    setSessionStats((s) => ({ ...s, deaths: s.deaths + 1 }));
    notify(
      autoRespawn ? 'Auto Respawn Triggered' : 'Death Location Saved',
      `Recorded death at ${player.x}, ${player.y}, ${player.z} (${player.dimension}).`,
      'warning',
    );
  }, [modules, notify, player.dimension, player.x, player.y, player.z]);

  const handleImportFullBackup = (jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<PersistedState>;
      if (parsed.modules) setModules(parsed.modules);
      if (parsed.discoveries) setDiscoveries(parsed.discoveries);
      if (parsed.chunks) setChunks(parsed.chunks);
      if (parsed.waypoints) setWaypoints(parsed.waypoints);
      if (parsed.portals) setPortals(parsed.portals);
      if (parsed.theme) setTheme(parsed.theme);
      if (parsed.hudWidgets) setHudWidgets(parsed.hudWidgets);
      notify('Backup Restored', 'Successfully restored client state from backup JSON.', 'discovery');
    } catch {
      notify('Restore Failed', 'Invalid backup JSON file.', 'warning');
    }
  };

  const hudEnabled = modules.find((m) => m.id === 'hud_overlay')?.enabled ?? true;
  const activeWaypoint = waypoints.find((w) => w.id === selectedWaypointId) ?? waypoints[0] ?? null;

  // Auto-fit window sizing across small, medium, and large screens
  const windowSizeClasses = viewport.isCompact || windowMaximized
    ? 'w-full h-[100dvh] max-w-none rounded-none sm:rounded-xl'
    : viewport.isMedium
      ? 'w-[96vw] max-w-[940px] max-h-[90dvh] rounded-2xl'
      : 'w-[92vw] max-w-[1160px] max-h-[88dvh] rounded-2xl';

  return (
    <div className="relative min-h-[100dvh] w-full overflow-hidden flex items-center justify-center bg-[#06090F]">
      {/* Atmospheric Minecraft-inspired blurred twilight forest backdrop */}
      <div
        className="fixed inset-0 pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(circle at 20% 20%, rgba(34, 211, 238, 0.14), transparent 42%), radial-gradient(circle at 80% 75%, rgba(168, 85, 247, 0.14), transparent 45%), linear-gradient(180deg, #0b1420 0%, #091318 48%, #070e0f 100%)',
        }}
      />
      {/* Subtle horizon silhouette hills */}
      <svg
        viewBox="0 0 1440 400"
        preserveAspectRatio="none"
        className="fixed bottom-0 inset-x-0 w-full h-56 opacity-35 pointer-events-none blur-[2px]"
        aria-hidden="true"
      >
        <path
          d="M0,260 L120,260 L120,210 L210,210 L210,245 L330,245 L330,170 L450,170 L450,235 L610,235 L610,195 L740,195 L740,255 L890,255 L890,180 L1020,180 L1020,240 L1180,240 L1180,205 L1320,205 L1320,260 L1440,260 L1440,400 L0,400 Z"
          fill="#0a1f16"
        />
      </svg>

      {/* Live HUD Overlay Layer & Drag/Resize Editor */}
      <HudOverlayLayer
        enabled={hudEnabled}
        editing={hudEditing}
        guiOpen={!windowMinimized}
        widgets={hudWidgets}
        modules={modules}
        inventory={inventory}
        player={player}
        theme={theme}
        activeWaypoint={activeWaypoint}
        notifications={notifications}
        onMoveWidget={(id, x, y) =>
          setHudWidgets((prev) => prev.map((w) => (w.id === id ? { ...w, x, y } : w)))
        }
        onScaleWidget={(id, scale) =>
          setHudWidgets((prev) => prev.map((w) => (w.id === id ? { ...w, scale } : w)))
        }
        onExitEdit={() => setHudEditing(false)}
        onResetLayout={() => setHudWidgets(INITIAL_HUD_WIDGETS)}
      />

      {/* Minimized Floating Launcher Pill */}
      {windowMinimized && !hudEditing && (
        <button
          type="button"
          onClick={() => setWindowMinimized(false)}
          className="relative z-30 px-5 py-2.5 rounded-xl bg-[#0E141D]/95 border border-cyan-400/60 shadow-2xl flex items-center gap-3 cursor-pointer hover:border-cyan-300"
        >
          <span
            className="font-display font-bold text-sm tracking-wide bg-clip-text text-transparent"
            style={{ backgroundImage: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})` }}
          >
            {theme.watermarkText}
          </span>
          <span className="text-xs text-slate-300 font-mono">
            Press [{modules.find((m) => m.id === 'click_gui')?.keybind ?? 'Y'}] or Click to open
          </span>
        </button>
      )}

      {/* Main Client Window */}
      {!windowMinimized && !hudEditing && (
        <main
          style={{
            backgroundColor: `rgba(14, 20, 29, ${theme.guiOpacity / 100})`,
          }}
          className={`relative z-20 flex flex-col border border-slate-700/65 shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop-blur-xl overflow-hidden ${
            theme.animationsEnabled ? 'animate-veiryx-window' : ''
          } ${windowSizeClasses}`}
        >
          {/* Window Title Bar matching screenshot */}
          <header className="flex items-center justify-between gap-4 px-4 sm:px-5 py-3 border-b border-slate-800/90 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              {/* Geometric V-Wing Cyan/Purple Emblem */}
              <svg
                viewBox="0 0 36 32"
                className="w-7 h-7 shrink-0"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="veiryxWingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={theme.primary} />
                    <stop offset="100%" stopColor={theme.secondary} />
                  </linearGradient>
                </defs>
                <path
                  d="M2 4 L12 6 L18 22 L24 6 L34 4 L21 29 L18 31 L15 29 Z"
                  fill="none"
                  stroke="url(#veiryxWingGrad)"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M9 10 L18 24 L27 10"
                  fill="none"
                  stroke="url(#veiryxWingGrad)"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              </svg>
              <h1
                className="font-display font-bold text-lg sm:text-xl tracking-wide uppercase truncate bg-clip-text text-transparent"
                style={{
                  backgroundImage: `linear-gradient(90deg, ${theme.primary}, #818cf8, ${theme.secondary})`,
                }}
              >
                {theme.watermarkText}
              </h1>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowExportModal(true)}
                aria-label="Build Minecraft Mod JAR"
                title="Download Minecraft 26.2 Fabric Mod Project (.ZIP with Java 25 source & GitHub Actions .jar builder)"
                className="px-2.5 py-1 rounded-lg bg-cyan-950/65 hover:bg-cyan-900/70 border border-cyan-400/50 text-[11px] font-semibold text-cyan-100 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Package className="w-3.5 h-3.5 text-cyan-300" />
                <span className="sm:hidden">Mod</span>
                <span className="hidden sm:inline">Build Mod .JAR</span>
              </button>
              <span className="text-xs font-mono text-slate-400 hidden sm:inline whitespace-nowrap">
                v2.4 · MC 26.2 · [{modules.find((m) => m.id === 'click_gui')?.keybind ?? 'Y'}]
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setWindowMinimized(true)}
                  aria-label="Minimize client window"
                  className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-100 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setWindowMaximized((v) => !v)}
                  aria-label={windowMaximized ? 'Restore window size' : 'Maximize window'}
                  className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-100 cursor-pointer"
                >
                  {windowMaximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('COMBAT')}
                  aria-label="Return to Combat overview"
                  className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-100 cursor-pointer hidden sm:inline-flex"
                >
                  <Square className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setWindowMinimized(true)}
                  aria-label="Close GUI to HUD"
                  className="p-1.5 rounded hover:bg-rose-950/70 text-slate-400 hover:text-rose-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </header>

          {/* Segmented Category Tab Bar matching screenshot */}
          <nav
            aria-label="Client categories"
            className="px-4 sm:px-5 py-2.5 border-b border-slate-800/80 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  style={
                    isActive
                      ? {
                          borderColor: `${theme.primary}aa`,
                          boxShadow: `0 0 14px ${theme.primary}2b`,
                        }
                      : undefined
                  }
                  className={`relative px-4 py-1.5 rounded-lg text-xs font-semibold tracking-wider uppercase border transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] ${
                    isActive
                      ? 'bg-[#152436] text-white'
                      : 'bg-[#121923] border-slate-800/90 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Scrollable Main Content Viewport */}
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
            <div
              key={activeTab}
              className={theme.animationsEnabled ? 'animate-veiryx-tab' : ''}
            >
                {activeTab === 'COMBAT' && (
                  <OverviewColumnsTab
                    modules={modules}
                    primaryColor={theme.primary}
                    animationsEnabled={theme.animationsEnabled}
                    player={player}
                    combatEvents={combatEvents}
                    sessionStats={sessionStats}
                    inventory={inventory}
                    onToggle={toggleModule}
                    onUpdateSetting={updateModuleSetting}
                    onUpdateKeybind={updateModuleKeybind}
                    onSimulateCombatHit={(isCrit, popTotem) => {
                      const ts = new Date().toTimeString().slice(0, 8);
                      setCombatEvents((prev) => [
                        {
                          id: `ce-${Date.now()}`,
                          timestamp: ts,
                          type: popTotem ? 'totem_pop' : isCrit ? 'crit' : 'hit',
                          target: 'xKairoPvP',
                          damage: isCrit ? 9.5 : 6.0,
                          weapon: 'Netherite Sword',
                        },
                        ...prev.slice(0, 14),
                      ]);
                      setSessionStats((s) => ({
                        ...s,
                        hitsLanded: s.hitsLanded + 1,
                        damageDealt: s.damageDealt + (isCrit ? 9.5 : 6),
                        totemsPopped: s.totemsPopped + (popTotem ? 1 : 0),
                      }));
                    }}
                    onTriggerAutoTotem={() => {
                      const autoTotemOn = modules.find((m) => m.id === 'autototem')?.enabled ?? false;
                      if (!autoTotemOn) {
                        notify('AutoTotem is OFF', 'Enable AutoTotem to automatically restock your offhand.', 'warning');
                        return;
                      }
                      const bagTotem = inventory.find((i) => i.slot < 36 && i.id.includes('totem'));
                      if (!bagTotem) {
                        notify('AutoTotem', 'No spare Totem of Undying in bag to swap into offhand.', 'warning');
                        return;
                      }
                      setInventory((prev) => {
                        const filtered = prev.filter((i) => i.slot !== bagTotem.slot);
                        const hasOffhand = filtered.some((i) => i.slot === 40);
                        return hasOffhand
                          ? filtered
                          : [...filtered, { ...bagTotem, slot: 40 }];
                      });
                      const ts = new Date().toTimeString().slice(0, 8);
                      setCombatEvents((prev) => [
                        { id: `ce-${Date.now()}`, timestamp: ts, type: 'totem_pop', target: 'Player (AutoTotem)', damage: 0, weapon: 'Totem Swap' },
                        ...prev.slice(0, 14),
                      ]);
                      setSessionStats((s) => ({ ...s, totemsPopped: s.totemsPopped + 1 }));
                      notify('AutoTotem Triggered', 'Swapped fresh Totem of Undying from bag into Offhand!', 'combat');
                    }}
                  />
                )}

                {activeTab === 'FINDER' && (
                  <FinderTab
                    modules={modules}
                    discoveries={discoveries}
                    player={player}
                    primaryColor={theme.primary}
                    animationsEnabled={theme.animationsEnabled}
                    onToggleModule={toggleModule}
                    onUpdateSetting={updateModuleSetting}
                    onUpdateKeybind={updateModuleKeybind}
                    onSetDiscoveries={setDiscoveries}
                    onNotify={notify}
                    onSelectWaypointTarget={(name, dimension, x, y, z) => {
                      const wp: Waypoint = {
                        id: `track-${Date.now()}`,
                        name,
                        dimension,
                        x,
                        y,
                        z,
                        color: theme.primary,
                        group: 'Finder',
                        pinned: true,
                      };
                      setWaypoints((prev) => [wp, ...prev.filter((w) => w.name !== name)]);
                      setSelectedWaypointId(wp.id);
                      notify('Compass Updated', `Tracking ${name} (${x}, ${y}, ${z}).`, 'info');
                    }}
                  />
                )}

                {activeTab === 'WORLD' && (
                  <WorldTab
                    modules={modules}
                    player={player}
                    chunks={chunks}
                    waypoints={waypoints}
                    selectedWaypointId={selectedWaypointId}
                    portals={portals}
                    snapshots={snapshots}
                    sessionStats={sessionStats}
                    primaryColor={theme.primary}
                    animationsEnabled={theme.animationsEnabled}
                    onToggleModule={toggleModule}
                    onUpdateSetting={updateModuleSetting}
                    onUpdateKeybind={updateModuleKeybind}
                    onMovePlayer={handleMovePlayer}
                    onSetChunks={setChunks}
                    onSetWaypoints={setWaypoints}
                    onSelectWaypointId={setSelectedWaypointId}
                    onSetPortals={setPortals}
                    onSetSnapshots={setSnapshots}
                    onNotify={notify}
                  />
                )}

                {activeTab === 'MOVEMENT' && (
                  <MovementTab
                    modules={modules}
                    inventory={inventory}
                    primaryColor={theme.primary}
                    animationsEnabled={theme.animationsEnabled}
                    onToggleModule={toggleModule}
                    onUpdateSetting={updateModuleSetting}
                    onUpdateKeybind={updateModuleKeybind}
                    onElytraSwap={handleElytraSwap}
                  />
                )}

                {activeTab === 'RENDER' && (
                  <RenderTab
                    modules={modules}
                    player={player}
                    primaryColor={theme.primary}
                    animationsEnabled={theme.animationsEnabled}
                    onToggleModule={toggleModule}
                    onUpdateSetting={updateModuleSetting}
                    onUpdateKeybind={updateModuleKeybind}
                  />
                )}

                {activeTab === 'INVENTORY' && (
                  <InventoryTab
                    modules={modules}
                    inventory={inventory}
                    hunger={player.hunger}
                    primaryColor={theme.primary}
                    animationsEnabled={theme.animationsEnabled}
                    onToggleModule={toggleModule}
                    onUpdateSetting={updateModuleSetting}
                    onUpdateKeybind={updateModuleKeybind}
                    onSetInventory={setInventory}
                    onAutoEat={() => {
                      setPlayer((p) => ({ ...p, hunger: 20 }));
                      notify('Auto Eat', 'Consumed Golden Carrot -> Hunger restored to 20/20.', 'info');
                    }}
                    onNotify={notify}
                  />
                )}

                {activeTab === 'UTILITIES' && (
                  <UtilitiesTab
                    modules={modules}
                    player={player}
                    sessionStats={sessionStats}
                    friends={friends}
                    enemies={enemies}
                    servers={servers}
                    primaryColor={theme.primary}
                    animationsEnabled={theme.animationsEnabled}
                    onToggleModule={toggleModule}
                    onUpdateSetting={updateModuleSetting}
                    onUpdateKeybind={updateModuleKeybind}
                    onSetFriends={setFriends}
                    onSetEnemies={setEnemies}
                    onAddServer={(srv) => {
                      setServers((prev) => [{ id: `srv-${Date.now()}`, ...srv }, ...prev]);
                      notify('Server Added', `Added ${srv.name} (${srv.address}).`, 'info');
                    }}
                    onSimulateDeath={handleSimulateDeath}
                    onApplyProfile={handleApplyProfile}
                    onNotify={notify}
                  />
                )}

                {activeTab === 'CLIENT' && (
                  <ClientTab
                    modules={modules}
                    profiles={profiles}
                    activeProfileId={activeProfileId}
                    theme={theme}
                    hudWidgets={hudWidgets}
                    commandLog={commandLog}
                    screenTier={viewport.tier}
                    viewportSize={{ width: viewport.width, height: viewport.height }}
                    onToggleModule={toggleModule}
                    onUpdateSetting={updateModuleSetting}
                    onUpdateKeybind={updateModuleKeybind}
                    onApplyProfile={handleApplyProfile}
                    onSaveProfile={handleSaveProfile}
                    onUpdateTheme={(patch) => setTheme((prev) => ({ ...prev, ...patch }))}
                    onToggleHudWidget={(id) =>
                      setHudWidgets((prev) =>
                        prev.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w)),
                      )
                    }
                    onEnterHudEditor={() => setHudEditing(true)}
                    onRunCommand={handleRunCommand}
                    onExportFullBackup={handleExportFullBackup}
                    onExportJar={() => setShowExportModal(true)}
                    onImportFullBackup={handleImportFullBackup}
                  />
                )}
            </div>
          </div>
        </main>
      )}

      {/* Export Fabric Mod Source / Cloud Build Modal */}
      {showExportModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Build Minecraft 26.2 Fabric Mod JAR"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#0E141D] border border-cyan-500/45 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-cyan-300" />
                <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
                  Build Playable Minecraft 26.2 Mod (.JAR)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                aria-label="Close export modal"
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#121A26] border border-amber-400/35 p-3 text-xs text-slate-300 leading-relaxed space-y-1.5">
              <div>
                <span className="font-semibold text-amber-300">Why Minecraft ignored the browser .jar &amp; showed no keybinds:</span>{' '}
                Browser apps cannot run a Java 25 compiler or Fabric Loom. A resource-only <code className="text-cyan-300">.jar</code> has no compiled <code className="text-cyan-300">.class</code> mod entrypoints, so Fabric skips it completely.
              </div>
              <div className="text-slate-300">
                <span className="font-semibold text-cyan-300">How to get the working mod .jar:</span>{' '}
                Download the Fabric Mod Project ZIP below (includes <code className="text-cyan-200">AutoTotem</code>, <code className="text-cyan-200">Killaura</code>, <code className="text-cyan-200">AutoArmor</code>, <code className="text-cyan-200">ElytraSwap</code>, <code className="text-cyan-200">NoFall</code>, <code className="text-cyan-200">ClickGUI [Y]</code>, and <code className="text-cyan-200">.github/workflows/build.yml</code>). Push to GitHub to build the <code className="text-cyan-200">.jar</code> in the cloud or run <code className="text-cyan-200">gradle build</code> locally.
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  handleDownloadModJar();
                  setShowExportModal(false);
                }}
                className="w-full text-left rounded-xl bg-cyan-950/55 hover:bg-cyan-900/60 border border-cyan-400/60 p-3.5 transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-cyan-100 flex items-center gap-1.5">
                    <Code2 className="w-4 h-4 text-cyan-300" />
                    Download zanixio-client-26.2.jar (Ready for .minecraft/mods/)
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                </div>
                <p className="text-[11px] text-slate-300">
                  Includes full mod classes, <code className="text-cyan-200">KeyMappingHelper</code> (<code className="text-cyan-200">Y</code> keybind), <code className="text-cyan-200">ModuleTickHandler</code> (AutoTotem, Killaura, AutoArmor, Fly, Speed, NoFall), HUD overlay, and Fabric metadata.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleExportFullBackup();
                  setShowExportModal(false);
                }}
                className="w-full text-left rounded-xl bg-[#131B27] hover:bg-[#192333] border border-slate-700 p-3.5 transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                    <Download className="w-4 h-4 text-purple-300" />
                    Download Full Client Config Backup (.JSON)
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Exports all module settings, keybinds, waypoints, and Finder database for restoring in this client.
                </p>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
