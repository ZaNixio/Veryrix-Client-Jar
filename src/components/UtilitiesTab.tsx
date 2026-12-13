import React, { useMemo, useRef, useState } from 'react';
import {
  Clock,
  Languages,
  MousePointerClick,
  Server,
  ShieldAlert,
  Users,
  Volume2,
} from 'lucide-react';
import type {
  ClientModule,
  ClientSessionStats,
  PlayerState,
  ServerEntry,
} from '../types/client';
import { ModuleCard } from './ModuleCard';
import { playDiscoveryChime, playHitSound, type HitSoundPreset } from '../utils/soundEngine';

interface UtilitiesTabProps {
  modules: ClientModule[];
  player: PlayerState;
  sessionStats: ClientSessionStats;
  friends: string[];
  enemies: string[];
  servers: ServerEntry[];
  primaryColor: string;
  animationsEnabled: boolean;
  onToggleModule: (id: string) => void;
  onUpdateSetting: (moduleId: string, settingKey: string, value: number | string | boolean) => void;
  onUpdateKeybind: (moduleId: string, key: string) => void;
  onSetFriends: (next: string[]) => void;
  onSetEnemies: (next: string[]) => void;
  onAddServer: (server: Omit<ServerEntry, 'id'>) => void;
  onSimulateDeath: () => void;
  onApplyProfile: (profileId: string) => void;
  onNotify: (title: string, message: string, kind?: 'info' | 'discovery' | 'warning' | 'combat') => void;
}

const PHRASE_DICTIONARY: Array<{ match: RegExp; translations: Record<string, string> }> = [
  {
    match: /hola|bonjour|hallo|olá/i,
    translations: {
      English: 'Hello everyone!',
      Spanish: '¡Hola a todos!',
      French: 'Bonjour à tous !',
      German: 'Hallo zusammen!',
    },
  },
  {
    match: /elytra|end ship|coords/i,
    translations: {
      English: 'Found an unlooted End Ship near outer ring!',
      Spanish: '¡Encontré un Barco del End sin saquear cerca del anillo exterior!',
      French: 'Vaisseau de l’End non pillé trouvé près de l’anneau extérieur !',
      German: 'Ungeplündertes Endschiff am äußeren Ring gefunden!',
    },
  },
  {
    match: /trade|diamond|help|ayuda|aide/i,
    translations: {
      English: 'Looking to trade resources near spawn.',
      Spanish: 'Busco intercambiar recursos cerca del spawn.',
      French: 'Je cherche à échanger des ressources près du spawn.',
      German: 'Suche Handelspartner in der Nähe vom Spawn.',
    },
  },
];

export const UtilitiesTab: React.FC<UtilitiesTabProps> = ({
  modules,
  player,
  sessionStats,
  friends,
  enemies,
  servers,
  primaryColor,
  animationsEnabled,
  onToggleModule,
  onUpdateSetting,
  onUpdateKeybind,
  onSetFriends,
  onSetEnemies,
  onAddServer,
  onSimulateDeath,
  onApplyProfile,
  onNotify,
}) => {
  const utilityModules = modules.filter((m) => m.category === 'UTILITIES');

  // CPS Tester
  const clickTimestampsRef = useRef<number[]>([]);
  const [liveCps, setLiveCps] = useState(0);

  // Friend / Enemy input
  const [playerInput, setPlayerInput] = useState('');

  // Chat Translator & Notifications
  const [chatInput, setChatInput] = useState('Hola amigos, found an Elytra near 1420 -640!');
  const [targetLang, setTargetLang] = useState('English');
  const [soundVolume, setSoundVolume] = useState(0.35);

  // Add Server form + Reconnect status
  const [showAddServer, setShowAddServer] = useState(false);
  const [srvName, setSrvName] = useState('');
  const [srvAddr, setSrvAddr] = useState('');
  const [reconnectState, setReconnectState] = useState<string | null>(null);

  const handleCpsClick = () => {
    const now = Date.now();
    clickTimestampsRef.current = [...clickTimestampsRef.current.filter((t) => now - t < 1000), now];
    setLiveCps(clickTimestampsRef.current.length);
  };

  const handleTestReconnect = () => {
    const autoRec = modules.find((m) => m.id === 'auto_reconnect');
    const delay = Number(autoRec?.settings.find((s) => s.key === 'delaySec')?.value ?? 5);
    if (!autoRec?.enabled) {
      onNotify('Auto Reconnect', 'Auto Reconnect is OFF — enable it to auto-rejoin on kick.', 'warning');
      return;
    }
    setReconnectState(`Reconnecting in ${delay}s...`);
    onNotify('Auto Reconnect', `Disconnected — retrying in ${delay}s.`, 'warning');
    window.setTimeout(() => {
      setReconnectState('Reconnected ✓');
      onNotify('Auto Reconnect', 'Rejoined server cleanly.', 'discovery');
    }, 1100);
  };

  const translatedChat = useMemo(() => {
    const hit = PHRASE_DICTIONARY.find((p) => p.match.test(chatInput));
    if (hit) return hit.translations[targetLang] ?? chatInput;
    return `[${targetLang} local translation] ${chatInput}`;
  }, [chatInput, targetLang]);

  const formatDuration = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-4">
      {/* Top Telemetry Cards: Playtime + Session Stats + CPS Tester + Sound Manager */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            Playtime &amp; Telemetry
          </div>
          <div className="text-lg font-mono font-bold text-white tabular-nums">
            {formatDuration(sessionStats.playtimeSeconds)}
          </div>
          <div className="text-xs font-mono text-slate-400 tabular-nums">
            FPS: <span className="text-emerald-400">{player.fps}</span> · Ping:{' '}
            <span className="text-cyan-300">{player.ping}ms</span>
          </div>
        </div>

        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-purple-300">
            Session &amp; Recovery Sim
          </div>
          <div className="text-xs font-mono text-slate-300 tabular-nums">
            Items: {sessionStats.itemsCollected} · Deaths: {sessionStats.deaths}
          </div>
          <div className="text-[11px] text-slate-400 truncate">
            Diamonds: {sessionStats.resources['Diamond Ore']} · Debris: {sessionStats.resources['Ancient Debris']} · Elytra: {sessionStats.resources['Elytra Found']}
          </div>
          <div className="flex items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={handleTestReconnect}
              className="flex-1 py-1 px-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10.5px] text-cyan-200 cursor-pointer whitespace-nowrap"
            >
              {reconnectState ?? 'Test Reconnect'}
            </button>
            <button
              type="button"
              onClick={onSimulateDeath}
              className="flex-1 py-1 px-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10.5px] text-rose-200 cursor-pointer whitespace-nowrap"
            >
              Test Death Log
            </button>
          </div>
        </div>

        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <MousePointerClick className="w-3.5 h-3.5" />
              CPS Display
            </span>
            <span className="text-sm font-mono font-bold text-white tabular-nums">{liveCps} CPS</span>
          </div>
          <button
            type="button"
            onClick={handleCpsClick}
            className="w-full py-1.5 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-400/50 text-xs font-medium text-cyan-100 cursor-pointer active:scale-95 transition-transform"
          >
            Click Rapidly to Measure
          </button>
        </div>

        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5" />
              Sound Manager
            </span>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              {Math.round(soundVolume * 100)}%
            </span>
          </div>
          <input
            type="range"
            aria-label="Client sound volume"
            min={0.05}
            max={0.8}
            step={0.05}
            value={soundVolume}
            onChange={(e) => setSoundVolume(Number(e.target.value))}
            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
          />
          <div className="flex gap-1.5">
            {(['Crit', 'Glass', 'Pop'] as HitSoundPreset[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => playHitSound(p, soundVolume)}
                className="flex-1 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
              >
                {p}
              </button>
            ))}
            <button
              type="button"
              onClick={() => playDiscoveryChime(soundVolume)}
              className="flex-1 py-1 rounded bg-purple-950/60 hover:bg-purple-900/60 text-[11px] text-purple-200 cursor-pointer"
            >
              Chime
            </button>
          </div>
        </div>
      </div>

      {/* Middle Section: Friend/Enemy Lists, Chat Translator, Server History & Profiles */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Friend & Enemy Manager */}
        <div className="rounded-xl bg-[#0F1621]/90 border border-slate-800 p-3.5 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            Friend &amp; Enemy Manager
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={playerInput}
              onChange={(e) => setPlayerInput(e.target.value)}
              placeholder="Player username..."
              aria-label="Player username"
              className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
            />
            <button
              type="button"
              onClick={() => {
                if (!playerInput.trim() || friends.includes(playerInput.trim())) return;
                onSetFriends([...friends, playerInput.trim()]);
                setPlayerInput('');
              }}
              className="px-2.5 py-1.5 rounded bg-emerald-950/60 border border-emerald-400/50 text-xs text-emerald-200 cursor-pointer"
            >
              +Friend
            </button>
            <button
              type="button"
              onClick={() => {
                if (!playerInput.trim() || enemies.includes(playerInput.trim())) return;
                onSetEnemies([...enemies, playerInput.trim()]);
                setPlayerInput('');
              }}
              className="px-2.5 py-1.5 rounded bg-rose-950/60 border border-rose-400/50 text-xs text-rose-200 cursor-pointer"
            >
              +Enemy
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="space-y-1">
              <div className="text-[11px] text-emerald-400 font-medium">Friends ({friends.length})</div>
              {friends.map((f) => (
                <div key={f} className="flex items-center justify-between bg-[#131B27] px-2 py-1 rounded border border-slate-800">
                  <span className="truncate text-slate-200">{f}</span>
                  <button
                    type="button"
                    onClick={() => onSetFriends(friends.filter((x) => x !== f))}
                    className="text-slate-500 hover:text-rose-300 cursor-pointer"
                    aria-label={`Remove friend ${f}`}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <div className="space-y-1">
              <div className="text-[11px] text-rose-400 font-medium flex items-center gap-1">
                <ShieldAlert className="w-3 h-3" />
                Enemies ({enemies.length})
              </div>
              {enemies.map((e) => (
                <div key={e} className="flex items-center justify-between bg-[#131B27] px-2 py-1 rounded border border-slate-800">
                  <span className="truncate text-slate-200">{e}</span>
                  <button
                    type="button"
                    onClick={() => onSetEnemies(enemies.filter((x) => x !== e))}
                    className="text-slate-500 hover:text-rose-300 cursor-pointer"
                    aria-label={`Remove enemy ${e}`}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chat Notifications & Translator */}
        <div className="rounded-xl bg-[#0F1621]/90 border border-slate-800 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Languages className="w-3.5 h-3.5" />
              Chat Translator &amp; Alerts
            </span>
            <select
              aria-label="Target language"
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-[11px] text-cyan-200"
            >
              <option value="English">English</option>
              <option value="Spanish">Spanish</option>
              <option value="French">French</option>
              <option value="German">German</option>
            </select>
          </div>
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            aria-label="Incoming chat message"
            className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-200"
          />
          <div className="rounded-lg bg-[#141D2B] border border-slate-800 p-2.5 text-xs text-cyan-100">
            {translatedChat}
          </div>
          <button
            type="button"
            onClick={() => onNotify('Chat Keyword Match', translatedChat, 'info')}
            className="w-full py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
          >
            Test Chat Keyword Notification
          </button>
        </div>

        {/* Server History & Server Profiles */}
        <div className="rounded-xl bg-[#0F1621]/90 border border-slate-800 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5" />
              Server History &amp; Profiles
            </div>
            <button
              type="button"
              onClick={() => setShowAddServer((v) => !v)}
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-cyan-200 cursor-pointer"
            >
              {showAddServer ? 'Close' : '+ Server'}
            </button>
          </div>
          {showAddServer && (
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="Server name"
                value={srvName}
                onChange={(e) => setSrvName(e.target.value)}
                className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
              />
              <input
                type="text"
                placeholder="play.example.net"
                value={srvAddr}
                onChange={(e) => setSrvAddr(e.target.value)}
                className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!srvName.trim() || !srvAddr.trim()) return;
                  onAddServer({
                    name: srvName.trim(),
                    address: srvAddr.trim(),
                    version: '26.2',
                    lastJoined: 'Just now',
                    playtimeMinutes: 1,
                    profileId: 'prof-default',
                  });
                  setSrvName('');
                  setSrvAddr('');
                  setShowAddServer(false);
                }}
                className="px-2.5 py-1 rounded bg-cyan-950/70 border border-cyan-400/50 text-xs text-cyan-100 cursor-pointer"
              >
                Add
              </button>
            </div>
          )}
          <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
            {servers.map((srv) => (
              <div key={srv.id} className="rounded-lg bg-[#131B27] border border-slate-800 p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{srv.name}</div>
                  <div className="text-[10.5px] font-mono text-slate-400 truncate">
                    {srv.address} · MC {srv.version} · {srv.playtimeMinutes}m
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onApplyProfile(srv.profileId)}
                  className="px-2.5 py-1 rounded bg-purple-950/60 hover:bg-purple-900/60 border border-purple-400/50 text-[11px] text-purple-100 shrink-0 cursor-pointer"
                >
                  Load Profile
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Utility Modules */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {utilityModules.map((mod) => (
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
