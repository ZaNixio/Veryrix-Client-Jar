export type ClientTabId =
  | 'COMBAT'
  | 'FINDER'
  | 'WORLD'
  | 'MOVEMENT'
  | 'RENDER'
  | 'INVENTORY'
  | 'UTILITIES'
  | 'CLIENT';

export type ModuleCategory =
  | 'COMBAT'
  | 'MOVEMENT'
  | 'RENDER'
  | 'FINDER'
  | 'WORLD'
  | 'INVENTORY'
  | 'UTILITIES'
  | 'CLIENT';

export type SettingType = 'number' | 'mode' | 'boolean' | 'color' | 'text';

export interface ModuleSetting {
  key: string;
  label: string;
  type: SettingType;
  value: number | string | boolean;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: string[];
  showInSummary?: boolean;
}

export interface ClientModule {
  id: string;
  name: string;
  category: ModuleCategory;
  overviewColumn?: 'COMBAT' | 'MOVEMENT' | 'RENDER_UTILITIES';
  isScreenshotCore?: boolean;
  enabled: boolean;
  toggleLabel?: 'ON/Toggle' | 'ON';
  keybind: string;
  description: string;
  dependencies?: string[];
  settings: ModuleSetting[];
}

export type DimensionId = 'Overworld' | 'Nether' | 'The End';

export type StructureCategory =
  | 'End Ship'
  | 'End City'
  | 'Ancient City'
  | 'Trial Chamber'
  | 'Woodland Mansion'
  | 'Ocean Monument'
  | 'Nether Fortress'
  | 'Bastion Remnant'
  | 'Stronghold'
  | 'Spawner'
  | 'Portal'
  | 'Village'
  | 'Buried Treasure'
  | 'Loot Cache';

export type EndShipStatus =
  | 'Unknown'
  | 'Discovered'
  | 'Visited'
  | 'Looted'
  | 'Elytra Collected';

export type VerificationStatus = 'confirmed' | 'predicted';

export interface DiscoveryEntry {
  id: string;
  name: string;
  category: StructureCategory;
  dimension: DimensionId;
  x: number;
  y: number;
  z: number;
  verification: VerificationStatus;
  shipStatus?: EndShipStatus;
  hasElytra?: boolean;
  lootSummary?: string[];
  notes?: string;
  discoveredAt: string;
  source: string;
}

export interface ChunkRecord {
  key: string; // `${dimension}:${cx},${cz}`
  cx: number;
  cz: number;
  dimension: DimensionId;
  biome: string;
  avgY: number;
  peakY: number;
  exploredAt: string;
  structuresFound: number;
}

export interface Waypoint {
  id: string;
  name: string;
  dimension: DimensionId;
  x: number;
  y: number;
  z: number;
  color: string;
  group: string;
  pinned: boolean;
}

export interface PortalNode {
  id: string;
  name: string;
  dimension: 'Overworld' | 'Nether';
  x: number;
  y: number;
  z: number;
  linkedPortalId?: string;
  notes?: string;
}

export interface WorldSnapshot {
  id: string;
  name: string;
  dimension: DimensionId;
  centerX: number;
  centerZ: number;
  radiusChunks: number;
  chunkCount: number;
  biomes: string[];
  discoveriesCount: number;
  createdAt: string;
}

export interface InventoryItem {
  slot: number; // 0-35 main/hotbar, 36-39 armor, 40 offhand
  id: string;
  name: string;
  count: number;
  maxStack: number;
  category: 'weapon' | 'tool' | 'armor' | 'food' | 'block' | 'utility' | 'shulker' | 'trash';
  durability?: number;
  maxDurability?: number;
  enchantments?: string[];
  shulkerContents?: { name: string; count: number }[];
}

export interface CombatEvent {
  id: string;
  timestamp: string;
  type: 'hit' | 'crit' | 'totem_pop' | 'kill' | 'damage_taken';
  target: string;
  damage: number;
  weapon: string;
}

export interface ParkourNode {
  t: number;
  x: number;
  y: number;
  z: number;
  onGround: boolean;
}

export interface ServerEntry {
  id: string;
  name: string;
  address: string;
  version: string;
  lastJoined: string;
  playtimeMinutes: number;
  profileId: string;
}

export interface ClientProfile {
  id: string;
  name: string;
  description: string;
  enabledModuleIds: string[];
  createdAt: string;
}

export interface HudWidgetConfig {
  id: string;
  label: string;
  visible: boolean;
  x: number; // percentage 0-90
  y: number; // percentage 0-90
  scale: number;
}

export interface ClientTheme {
  primary: string;
  secondary: string;
  guiOpacity: number;
  animationSpeed: 'snappy' | 'smooth' | 'instant';
  animationsEnabled: boolean;
  watermarkText: string;
  watermarkShowVersion: boolean;
  notificationDurationMs: number;
  notificationStyle: 'slide' | 'compact' | 'minimal';
}

export interface ToastNotification {
  id: string;
  title: string;
  message: string;
  kind: 'info' | 'discovery' | 'warning' | 'combat';
  createdAt: number;
}

export interface PlayerState {
  dimension: DimensionId;
  x: number;
  y: number;
  z: number;
  yaw: number; // degrees 0-360
  biome: string;
  health: number;
  maxHealth: number;
  hunger: number;
  fps: number;
  ping: number;
  cps: number;
  lastDeath: { dimension: DimensionId; x: number; y: number; z: number; cause: string; time: string } | null;
}

export interface ClientSessionStats {
  playtimeSeconds: number;
  distanceTravelled: number;
  chunksExploredSession: number;
  itemsCollected: number;
  deaths: number;
  damageDealt: number;
  hitsLanded: number;
  totemsPopped: number;
  resources: Record<string, number>;
}
