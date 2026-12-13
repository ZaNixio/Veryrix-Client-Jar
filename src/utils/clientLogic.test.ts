import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDiscoveryUnique,
  filterAndSortDiscoveries,
  findNearestUnlootedElytra,
  parseAndMergeFinderImport,
} from './finderLogic';
import {
  addExploredChunkUnique,
  autoLinkPortals,
  calculateCompassBearing,
  calculatePortalPartnerCoords,
  coordsToChunk,
  simulateProjectileArc,
} from './worldLogic';
import {
  autoEquipBestArmor,
  autoRefillHotbar,
  cleanTrashSlots,
  getLowDurabilityItems,
  pickBestToolForTarget,
  sortInventorySlots,
} from './inventoryLogic';
import { parseClientCommand, resolveDependenciesOnEnable } from './commandParser';
import {
  buildFabricModProjectEntries,
  buildJarArchive,
  buildVeiryxJarEntries,
  crc32,
} from './jarBuilder';
import type { ClientModule, DiscoveryEntry, InventoryItem, PortalNode } from '../types/client';

test('finder deduplication prevents duplicate discoveries within tolerance', () => {
  const initial: DiscoveryEntry[] = [
    {
      id: 'ship-1',
      name: 'Outer Ring End Ship #1',
      category: 'End Ship',
      dimension: 'The End',
      x: 1200,
      y: 94,
      z: -450,
      verification: 'confirmed',
      shipStatus: 'Discovered',
      hasElytra: true,
      discoveredAt: '2026-12-10T10:00:00Z',
      source: 'Chunk Scanner',
    },
  ];

  const dupRes = addDiscoveryUnique(initial, {
    ...initial[0],
    id: 'ship-dup',
    x: 1210,
    z: -445,
  });
  assert.equal(dupRes.added, false);
  assert.equal(dupRes.entries.length, 1);

  const uniqueRes = addDiscoveryUnique(initial, {
    ...initial[0],
    id: 'ship-2',
    x: 1850,
    z: 920,
  });
  assert.equal(uniqueRes.added, true);
  assert.equal(uniqueRes.entries.length, 2);
});

test('findNearestUnlootedElytra skips looted and collected ships', () => {
  const entries: DiscoveryEntry[] = [
    {
      id: 's1',
      name: 'Looted Ship',
      category: 'End Ship',
      dimension: 'The End',
      x: 100,
      y: 90,
      z: 100,
      verification: 'confirmed',
      shipStatus: 'Elytra Collected',
      discoveredAt: '2026-12-10T10:00:00Z',
      source: 'Scanner',
    },
    {
      id: 's2',
      name: 'Far Unlooted Ship',
      category: 'End Ship',
      dimension: 'The End',
      x: 2000,
      y: 90,
      z: 0,
      verification: 'confirmed',
      shipStatus: 'Discovered',
      discoveredAt: '2026-12-10T10:00:00Z',
      source: 'Scanner',
    },
    {
      id: 's3',
      name: 'Mid Unlooted Ship',
      category: 'End Ship',
      dimension: 'The End',
      x: 900,
      y: 90,
      z: 0,
      verification: 'confirmed',
      shipStatus: 'Visited',
      discoveredAt: '2026-12-10T10:00:00Z',
      source: 'Scanner',
    },
  ];

  const nearest = findNearestUnlootedElytra(entries, { dimension: 'The End', x: 0, y: 64, z: 0 });
  assert.ok(nearest);
  assert.equal(nearest.entry.id, 's3');
  assert.equal(nearest.distance, 900);
});

test('finder import merges valid entries and skips duplicates', () => {
  const existing: DiscoveryEntry[] = [
    {
      id: 'a1',
      name: 'Ancient City Alpha',
      category: 'Ancient City',
      dimension: 'Overworld',
      x: -500,
      y: -48,
      z: 800,
      verification: 'confirmed',
      discoveredAt: '2026-12-10T10:00:00Z',
      source: 'Local',
    },
  ];

  const payload = JSON.stringify([
    { name: 'Ancient City Dup', category: 'Ancient City', dimension: 'Overworld', x: -505, y: -48, z: 802 },
    { name: 'Bastion East', category: 'Bastion Remnant', dimension: 'Nether', x: 420, y: 68, z: -210, verification: 'predicted' },
  ]);

  const res = parseAndMergeFinderImport(existing, payload);
  assert.equal(res.addedCount, 1);
  assert.equal(res.skippedDuplicates, 1);
  assert.equal(res.entries.length, 2);
});

test('filterAndSortDiscoveries filters by verification and sorts by distance', () => {
  const entries: DiscoveryEntry[] = [
    {
      id: '1',
      name: 'Far Mansion',
      category: 'Woodland Mansion',
      dimension: 'Overworld',
      x: 5000,
      y: 70,
      z: 0,
      verification: 'predicted',
      discoveredAt: '2026-12-10T09:00:00Z',
      source: 'Seed',
    },
    {
      id: '2',
      name: 'Near Fortress',
      category: 'Nether Fortress',
      dimension: 'Nether',
      x: 300,
      y: 64,
      z: 400,
      verification: 'confirmed',
      discoveredAt: '2026-12-10T10:00:00Z',
      source: 'Visual',
    },
  ];

  const confirmedOnly = filterAndSortDiscoveries(entries, {
    query: '',
    category: 'All',
    verification: 'confirmed',
    dimension: 'All',
    sortBy: 'distance',
    playerPos: { dimension: 'Overworld', x: 0, y: 64, z: 0 },
  });

  assert.equal(confirmedOnly.length, 1);
  assert.equal(confirmedOnly[0].id, '2');
  assert.equal(confirmedOnly[0].distance, 500);
});

test('world chunk deduplication and portal 8:1 linking work accurately', () => {
  assert.deepEqual(coordsToChunk(-17, 32), { cx: -2, cz: 2 });

  const c1 = addExploredChunkUnique([], {
    cx: 10,
    cz: -4,
    dimension: 'Overworld',
    biome: 'Plains',
    avgY: 68,
    peakY: 74,
    exploredAt: '2026-12-13T10:00:00Z',
    structuresFound: 0,
  });
  assert.equal(c1.added, true);

  const c2 = addExploredChunkUnique(c1.history, {
    cx: 10,
    cz: -4,
    dimension: 'Overworld',
    biome: 'Plains',
    avgY: 68,
    peakY: 74,
    exploredAt: '2026-12-13T10:01:00Z',
    structuresFound: 0,
  });
  assert.equal(c2.added, false);
  assert.equal(c2.history.length, 1);

  const partner = calculatePortalPartnerCoords(800, 64, -1600, 'Overworld');
  assert.deepEqual(partner, { dimension: 'Nether', x: 100, y: 64, z: -200 });

  const portals: PortalNode[] = [
    { id: 'ow-1', name: 'Base Hub', dimension: 'Overworld', x: 800, y: 64, z: -1600 },
    { id: 'ne-1', name: 'Nether Hub', dimension: 'Nether', x: 102, y: 70, z: -198 },
  ];
  const linked = autoLinkPortals(portals);
  assert.equal(linked[0].linkedPortalId, 'ne-1');
  assert.equal(linked[1].linkedPortalId, 'ow-1');
});

test('compass bearing and projectile arc compute valid coordinates', () => {
  const bearing = calculateCompassBearing(0, 0, 100, 0, 0);
  assert.equal(bearing.distance, 100);
  assert.equal(bearing.cardinal, 'E');
  assert.equal(bearing.bearingDeg, 90);

  const arc = simulateProjectileArc({ velocity: 2.8, pitchDeg: 35, gravity: 0.05, drag: 0.99 });
  assert.ok(arc.length > 5);
  assert.ok(arc[1].x > 0);
});

test('inventory automation sorts, cleans trash, equips armor, and detects durability warnings', () => {
  const items: InventoryItem[] = [
    { slot: 5, id: 'rotten_flesh', name: 'Rotten Flesh', count: 14, maxStack: 64, category: 'trash' },
    { slot: 2, id: 'diamond_chestplate', name: 'Diamond Chestplate', count: 1, maxStack: 1, category: 'armor', durability: 40, maxDurability: 528 },
    { slot: 8, id: 'netherite_pickaxe', name: 'Netherite Pickaxe', count: 1, maxStack: 1, category: 'tool', durability: 1800, maxDurability: 2031 },
    { slot: 38, id: 'iron_chestplate', name: 'Iron Chestplate', count: 1, maxStack: 1, category: 'armor', durability: 200, maxDurability: 240 },
  ];

  const armorRes = autoEquipBestArmor(items);
  assert.equal(armorRes.swappedSlots.length, 1);
  assert.equal(armorRes.updated.find((i) => i.slot === 38)?.id, 'diamond_chestplate');

  const tool = pickBestToolForTarget(items, 'stone');
  assert.equal(tool?.id, 'netherite_pickaxe');

  const lowDur = getLowDurabilityItems(items, 15);
  assert.equal(lowDur.length, 1);
  assert.equal(lowDur[0].id, 'diamond_chestplate');

  const cleaned = cleanTrashSlots(items);
  assert.equal(cleaned.removedCount, 1);
  assert.equal(cleaned.cleaned.some((i) => i.id === 'rotten_flesh'), false);

  const sorted = sortInventorySlots(cleaned.cleaned);
  assert.equal(sorted.find((i) => i.id === 'netherite_pickaxe')?.slot, 0);
});

test('command parser and dependency resolver handle commands and dependencies', () => {
  assert.deepEqual(parseClientCommand('.toggle Killaura'), { type: 'toggle', moduleQuery: 'Killaura' });
  assert.deepEqual(parseClientCommand('.bind Fly G'), { type: 'bind', moduleQuery: 'Fly', key: 'G' });
  assert.deepEqual(parseClientCommand('.wp add Stronghold 1200 32 -900'), {
    type: 'wp_add',
    name: 'Stronghold',
    x: 1200,
    y: 32,
    z: -900,
  });
  assert.deepEqual(parseClientCommand('.finder nearest'), { type: 'finder_nearest' });

  const mods: ClientModule[] = [
    {
      id: 'killaura',
      name: 'Killaura',
      category: 'COMBAT',
      enabled: false,
      keybind: 'R',
      description: '',
      dependencies: ['aura_target'],
      settings: [],
    },
    {
      id: 'aura_target',
      name: 'Aura Target',
      category: 'COMBAT',
      enabled: false,
      keybind: 'NONE',
      description: '',
      settings: [],
    },
  ];
  assert.deepEqual(resolveDependenciesOnEnable(mods, 'killaura'), ['aura_target']);
});

test('jarBuilder computes standard CRC-32 and creates valid JAR/ZIP binary structure', () => {
  const check = crc32(new TextEncoder().encode('123456789'));
  assert.equal(check, 0xcbf43926);

  const entries = buildVeiryxJarEntries({
    brandName: 'VEIRYX CLIENT',
    modules: [],
    discoveries: [],
    waypoints: [],
    portals: [],
    profiles: [],
    theme: { primary: '#22d3ee' },
    hudWidgets: [],
  });
  assert.ok(entries.some((e) => e.path === 'META-INF/MANIFEST.MF'));
  assert.ok(entries.some((e) => e.path === 'fabric.mod.json'));

  const jarBytes = buildJarArchive(entries);
  const view = new DataView(jarBytes.buffer, jarBytes.byteOffset, jarBytes.byteLength);
  // Local file header signature PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50);
  // End of central directory signature PK\x05\x06 at end - 22
  assert.equal(view.getUint32(jarBytes.length - 22, true), 0x06054b50);
  assert.equal(view.getUint16(jarBytes.length - 12, true), entries.length);
});

test('autoRefillHotbar tops up low hotbar stacks from bag slots', () => {
  const items: InventoryItem[] = [
    { slot: 3, id: 'golden_carrot', name: 'Golden Carrot', count: 4, maxStack: 64, category: 'food' },
    { slot: 14, id: 'golden_carrot', name: 'Golden Carrot', count: 64, maxStack: 64, category: 'food' },
  ];
  const res = autoRefillHotbar(items, 8);
  assert.equal(res.refilledSlots.length, 1);
  assert.equal(res.updated.find((i) => i.slot === 3)?.count, 64);
  assert.equal(res.updated.find((i) => i.slot === 14)?.count, 4);
});

test('buildFabricModProjectEntries includes Minecraft 26.2 Java 25 Fabric Loom files, GitHub workflow, KeyMappingHelper, and AutoTotem', () => {
  const entries = buildFabricModProjectEntries({
    brandName: 'VEIRYX CLIENT',
    modules: [{ id: 'click_gui', name: 'ClickGUI', category: 'CLIENT', enabled: true, keybind: 'Y' }],
    discoveries: [],
    waypoints: [],
    portals: [],
    profiles: [],
    theme: { primary: '#22d3ee' },
    hudWidgets: [],
  });

  const buildGradle = entries.find((e) => e.path === 'build.gradle');
  assert.ok(buildGradle && typeof buildGradle.content === 'string');
  assert.ok(buildGradle.content.includes('net.fabricmc.fabric-loom'));
  assert.ok(!buildGradle.content.includes('modImplementation'));

  const modJava = entries.find((e) => e.path.endsWith('VeiryxClientMod.java'));
  assert.ok(modJava && typeof modJava.content === 'string');
  assert.ok(modJava.content.includes('GLFW.GLFW_KEY_Y'));
  assert.ok(modJava.content.includes('KeyMappingHelper.registerKeyMapping'));
  assert.ok(modJava.content.includes('HudElementRegistry.attachElementBefore'));

  const tickJava = entries.find((e) => e.path.endsWith('ModuleTickHandler.java'));
  assert.ok(tickJava && typeof tickJava.content === 'string');
  assert.ok(tickJava.content.includes('Items.TOTEM_OF_UNDYING'));
  assert.ok(tickJava.content.includes('performElytraSwap'));

  const workflow = entries.find((e) => e.path === '.github/workflows/build.yml');
  assert.ok(workflow && typeof workflow.content === 'string');
  assert.ok(workflow.content.includes('java-version: "25"'));

  const lang = entries.find((e) => e.path.endsWith('lang/en_us.json'));
  assert.ok(lang && typeof lang.content === 'string');
  assert.ok(lang.content.includes('Open ClickGUI'));

  const archive = buildJarArchive(entries);
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint16(archive.length - 12, true), entries.length);
});

