import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Box,
  Hammer,
  PackagePlus,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import type { ClientModule, InventoryItem } from '../types/client';
import {
  autoEquipBestArmor,
  autoRefillHotbar,
  cleanTrashSlots,
  getLowDurabilityItems,
  pickBestToolForTarget,
  sortInventorySlots,
} from '../utils/inventoryLogic';
import { ModuleCard } from './ModuleCard';

interface InventoryTabProps {
  modules: ClientModule[];
  inventory: InventoryItem[];
  hunger: number;
  primaryColor: string;
  animationsEnabled: boolean;
  onToggleModule: (id: string) => void;
  onUpdateSetting: (moduleId: string, settingKey: string, value: number | string | boolean) => void;
  onUpdateKeybind: (moduleId: string, key: string) => void;
  onSetInventory: (next: InventoryItem[]) => void;
  onAutoEat: () => void;
  onNotify: (title: string, message: string, kind?: 'info' | 'discovery' | 'warning' | 'combat') => void;
}

const POTION_EFFECTS = [
  { name: 'Speed II', duration: '02:14', color: 'text-cyan-300' },
  { name: 'Strength II', duration: '01:08', color: 'text-rose-300' },
  { name: 'Fire Resistance', duration: '06:42', color: 'text-amber-300' },
];

export const InventoryTab: React.FC<InventoryTabProps> = ({
  modules,
  inventory,
  hunger,
  primaryColor,
  animationsEnabled,
  onToggleModule,
  onUpdateSetting,
  onUpdateKeybind,
  onSetInventory,
  onAutoEat,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<number>(15);
  const [targetBlock, setTargetBlock] = useState<'stone' | 'wood' | 'dirt' | 'entity'>('stone');

  const inventoryModules = modules.filter((m) => m.category === 'INVENTORY');
  const durabilityThreshold = Number(
    modules.find((m) => m.id === 'durability_warning')?.settings.find((s) => s.key === 'threshold')?.value ?? 20,
  );

  const lowDurabilityItems = useMemo(
    () => getLowDurabilityItems(inventory, durabilityThreshold),
    [inventory, durabilityThreshold],
  );

  const bestTool = useMemo(
    () => pickBestToolForTarget(inventory, targetBlock),
    [inventory, targetBlock],
  );

  const matchingSlotSet = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return new Set<number>();
    return new Set(
      inventory
        .filter((i) => i.name.toLowerCase().includes(q) || i.category.toLowerCase().includes(q))
        .map((i) => i.slot),
    );
  }, [inventory, searchQuery]);

  const itemTotals = useMemo(() => {
    const totems = inventory.filter((i) => i.id.includes('totem')).reduce((a, b) => a + b.count, 0);
    const pearls = inventory.filter((i) => i.id.includes('pearl')).reduce((a, b) => a + b.count, 0);
    const rockets = inventory.filter((i) => i.id.includes('firework')).reduce((a, b) => a + b.count, 0);
    return { totems, pearls, rockets };
  }, [inventory]);

  const inspectedItem = inventory.find((i) => i.slot === selectedSlot) ?? inventory[0];

  const handleSort = () => {
    const sorted = sortInventorySlots(inventory);
    onSetInventory(sorted);
    onNotify('Inventory Sorted', 'Organized 36 main & hotbar slots by category.', 'info');
  };

  const handleCleanTrash = () => {
    const res = cleanTrashSlots(inventory);
    onSetInventory(res.cleaned);
    onNotify(
      'Inventory Cleaner',
      res.removedCount > 0 ? `Removed ${res.removedCount} unwanted trash stack(s).` : 'No trash items found.',
      'info',
    );
  };

  const handleAutoArmor = () => {
    const res = autoEquipBestArmor(inventory);
    onSetInventory(res.updated);
    onNotify(
      'Auto Armor',
      res.swappedSlots.length > 0 ? `Equipped: ${res.swappedSlots.join(', ')}` : 'Best available armor already equipped.',
      'info',
    );
  };

  const handleAutoRefill = () => {
    const minCount = Number(
      modules.find((m) => m.id === 'auto_refill')?.settings.find((s) => s.key === 'minCount')?.value ?? 8,
    );
    const res = autoRefillHotbar(inventory, minCount);
    onSetInventory(res.updated);
    onNotify(
      'Auto Refill',
      res.refilledSlots.length > 0
        ? `Refilled: ${res.refilledSlots.join(', ')}`
        : 'All hotbar stacks are above refill threshold.',
      'info',
    );
  };

  const renderSlot = (slotIdx: number, labelPrefix?: string) => {
    const item = inventory.find((i) => i.slot === slotIdx);
    const isMatch = matchingSlotSet.has(slotIdx);
    const isSelected = selectedSlot === slotIdx;
    const isBestTool = bestTool && item && bestTool.slot === item.slot;
    const durPct =
      item?.durability && item.maxDurability
        ? Math.round((item.durability / item.maxDurability) * 100)
        : null;

    return (
      <button
        key={slotIdx}
        type="button"
        onClick={() => setSelectedSlot(slotIdx)}
        aria-label={item ? `${item.name} slot ${slotIdx}` : `Empty slot ${slotIdx}`}
        className={`relative h-12 rounded-lg border p-1 text-left transition-all cursor-pointer flex flex-col justify-between ${
          isSelected
            ? 'bg-[#1a2739] border-cyan-400'
            : isMatch
              ? 'bg-purple-950/50 border-purple-400'
              : isBestTool
                ? 'bg-emerald-950/40 border-emerald-400/70'
                : 'bg-[#121925] border-slate-800 hover:border-slate-600'
        }`}
      >
        <div className="flex items-start justify-between gap-1">
          <span className="text-[9.5px] font-medium text-slate-200 leading-tight line-clamp-2">
            {item ? item.name : labelPrefix ?? ''}
          </span>
          {item && item.count > 1 && (
            <span className="text-[10px] font-mono text-cyan-300 font-semibold shrink-0 tabular-nums">
              {item.count}
            </span>
          )}
        </div>
        {durPct !== null && (
          <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full ${durPct <= durabilityThreshold ? 'bg-rose-500' : 'bg-cyan-400'}`}
              style={{ width: `${durPct}%` }}
            />
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Automation Bar & Counters */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSort}
              className="px-3 py-1.5 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-400/50 text-xs font-medium text-cyan-100 flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              Sort Bag
            </button>
            <button
              type="button"
              onClick={handleCleanTrash}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clean Trash
            </button>
            <button
              type="button"
              onClick={handleAutoArmor}
              className="px-3 py-1.5 rounded-lg bg-purple-950/60 hover:bg-purple-900/60 border border-purple-400/50 text-xs font-medium text-purple-100 flex items-center gap-1.5 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              Auto Armor
            </button>
            <button
              type="button"
              onClick={handleAutoRefill}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <PackagePlus className="w-3.5 h-3.5" />
              Auto Refill
            </button>
            <button
              type="button"
              onClick={onAutoEat}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Utensils className="w-3.5 h-3.5" />
              Auto Eat ({hunger}/20)
            </button>
          </div>

          <div className="relative min-w-[180px] flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Item Search..."
              aria-label="Search inventory items"
              className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        {/* Item Counter & Low Durability */}
        <div className="rounded-xl bg-[#101824]/95 border border-slate-800 p-3.5 flex items-center justify-between gap-3">
          <div className="space-y-0.5 text-xs font-mono tabular-nums">
            <div className="text-slate-400">Item Counter</div>
            <div className="text-slate-200">
              Totems: <span className="text-cyan-300">{itemTotals.totems}</span> · Pearls:{' '}
              <span className="text-purple-300">{itemTotals.pearls}</span> · Rockets:{' '}
              <span className="text-slate-100">{itemTotals.rockets}</span>
            </div>
          </div>
          {lowDurabilityItems.length > 0 && (
            <div className="flex items-center gap-1.5 text-xs text-amber-300 font-medium shrink-0">
              <AlertTriangle className="w-4 h-4" />
              <span>{lowDurabilityItems.length} Low Dur</span>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Inventory Grid + Shulker/Chest/AutoTool Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <div className="lg:col-span-2 rounded-xl bg-[#0F1621]/90 border border-slate-800 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Player Inventory (Armor · Bag · Hotbar)
            </span>
            <div className="flex items-center gap-1.5 text-[11px]">
              <Hammer className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-slate-400">Auto Tool Target:</span>
              {(['stone', 'wood', 'dirt', 'entity'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTargetBlock(t)}
                  className={`px-2 py-0.5 rounded border capitalize cursor-pointer ${
                    targetBlock === t
                      ? 'bg-emerald-950/60 border-emerald-400 text-emerald-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Armor + Offhand row */}
          <div className="grid grid-cols-5 gap-1.5">
            {renderSlot(39, 'Helmet')}
            {renderSlot(38, 'Chest')}
            {renderSlot(37, 'Legs')}
            {renderSlot(36, 'Boots')}
            {renderSlot(40, 'Offhand')}
          </div>

          {/* Main 27 slots (9-35) */}
          <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5">
            {Array.from({ length: 27 }, (_, i) => renderSlot(i + 9))}
          </div>

          {/* Hotbar 9 slots (0-8) */}
          <div className="pt-2 border-t border-slate-800 grid grid-cols-3 sm:grid-cols-9 gap-1.5">
            {Array.from({ length: 9 }, (_, i) => renderSlot(i))}
          </div>
        </div>

        {/* Right Column: Shulker Preview, Chest Info, Potion Info */}
        <div className="space-y-3">
          <div className="rounded-xl bg-[#0F1621]/90 border border-slate-800 p-3.5 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
              <Box className="w-3.5 h-3.5" />
              Shulker &amp; Container Inspector
            </div>
            {inspectedItem ? (
              <div className="space-y-2">
                <div className="text-sm font-semibold text-white">{inspectedItem.name}</div>
                <div className="text-[11px] text-slate-400 font-mono">
                  Slot #{inspectedItem.slot} · Category: {inspectedItem.category}
                  {inspectedItem.durability !== undefined &&
                    ` · Durability ${inspectedItem.durability}/${inspectedItem.maxDurability}`}
                </div>
                {inspectedItem.enchantments && (
                  <div className="text-[11px] text-cyan-300">
                    {inspectedItem.enchantments.join(' · ')}
                  </div>
                )}
                {inspectedItem.shulkerContents ? (
                  <div className="rounded-lg bg-[#141C2A] border border-purple-500/30 p-2.5 space-y-1.5">
                    <div className="text-[11px] font-semibold text-purple-200">
                      Shulker Preview ({inspectedItem.shulkerContents.length} stacks)
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {inspectedItem.shulkerContents.map((sc) => (
                        <div
                          key={sc.name}
                          className="bg-slate-900/90 border border-slate-800 rounded px-2 py-1 flex items-center justify-between text-[11px]"
                        >
                          <span className="text-slate-200 truncate">{sc.name}</span>
                          <span className="font-mono text-cyan-300 ml-1">{sc.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-500">
                    Click a Shulker Box (slots 15 or 16) to preview its contents.
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-slate-400">Select an inventory slot to inspect.</div>
            )}
          </div>

          <div className="rounded-xl bg-[#0F1621]/90 border border-slate-800 p-3.5 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                Potion &amp; Chest Info
              </span>
              <span className="text-[10px] font-mono text-slate-400 whitespace-nowrap shrink-0">54 Slots</span>
            </div>
            <div className="space-y-1">
              {POTION_EFFECTS.map((ef) => (
                <div key={ef.name} className="flex items-center justify-between text-xs py-0.5">
                  <span className={ef.color}>{ef.name}</span>
                  <span className="font-mono text-slate-400 tabular-nums">{ef.duration}</span>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-300 space-y-1">
              <div className="font-semibold text-purple-300">Opened Container Summary</div>
              <div className="flex justify-between font-mono text-slate-400">
                <span>18x Totems · 4x64 Rockets</span>
                <span className="text-cyan-300">68% Full</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Inventory Modules */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {inventoryModules.map((mod) => (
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
