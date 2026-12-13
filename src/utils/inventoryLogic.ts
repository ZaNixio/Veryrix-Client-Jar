import type { InventoryItem } from '../types/client';

const CATEGORY_ORDER: Record<InventoryItem['category'], number> = {
  weapon: 1,
  tool: 2,
  armor: 3,
  food: 4,
  shulker: 5,
  utility: 6,
  block: 7,
  trash: 8,
};

function getArmorTierScore(id: string): number {
  const lower = id.toLowerCase();
  if (lower.includes('netherite')) return 60;
  if (lower.includes('diamond')) return 50;
  if (lower.includes('iron')) return 40;
  if (lower.includes('chainmail')) return 30;
  if (lower.includes('gold')) return 20;
  if (lower.includes('leather')) return 10;
  return 0;
}

export function sortInventorySlots(items: InventoryItem[]): InventoryItem[] {
  const equipped = items.filter((item) => item.slot >= 36);
  const bag = items
    .filter((item) => item.slot < 36)
    .sort((a, b) => {
      const catDiff = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
      if (catDiff !== 0) return catDiff;
      return a.name.localeCompare(b.name);
    })
    .map((item, idx) => ({ ...item, slot: idx }));

  return [...bag, ...equipped];
}

export function findTrashSlots(items: InventoryItem[]): InventoryItem[] {
  return items.filter((item) => item.slot < 36 && item.category === 'trash');
}

export function cleanTrashSlots(items: InventoryItem[]): {
  cleaned: InventoryItem[];
  removedCount: number;
} {
  const trash = findTrashSlots(items);
  const trashSlots = new Set(trash.map((t) => t.slot));
  return {
    cleaned: items.filter((item) => !trashSlots.has(item.slot)),
    removedCount: trash.length,
  };
}

export function autoEquipBestArmor(items: InventoryItem[]): {
  updated: InventoryItem[];
  swappedSlots: string[];
} {
  const armorSlots: Array<{ slot: number; keyword: string; label: string }> = [
    { slot: 39, keyword: 'helmet', label: 'Helmet' },
    { slot: 38, keyword: 'chestplate', label: 'Chestplate' },
    { slot: 37, keyword: 'leggings', label: 'Leggings' },
    { slot: 36, keyword: 'boots', label: 'Boots' },
  ];

  let next = [...items];
  const swappedSlots: string[] = [];

  for (const target of armorSlots) {
    const equipped = next.find((i) => i.slot === target.slot);
    const equippedScore = equipped ? getArmorTierScore(equipped.id) : -1;

    const candidates = next
      .filter((i) => i.slot < 36 && i.category === 'armor' && i.id.toLowerCase().includes(target.keyword))
      .sort((a, b) => getArmorTierScore(b.id) - getArmorTierScore(a.id));

    const best = candidates[0];
    if (best && getArmorTierScore(best.id) > equippedScore) {
      const oldBagSlot = best.slot;
      next = next.map((item) => {
        if (item.slot === best.slot) return { ...item, slot: target.slot };
        if (equipped && item.slot === target.slot) return { ...item, slot: oldBagSlot };
        return item;
      });
      swappedSlots.push(`${target.label}: ${best.name}`);
    }
  }

  return { updated: next, swappedSlots };
}

export function pickBestToolForTarget(
  items: InventoryItem[],
  targetType: 'stone' | 'wood' | 'dirt' | 'entity',
): InventoryItem | null {
  const keywordMap: Record<typeof targetType, string> = {
    stone: 'pickaxe',
    wood: 'axe',
    dirt: 'shovel',
    entity: 'sword',
  };
  const kw = keywordMap[targetType];

  const matching = items
    .filter((i) => i.id.toLowerCase().includes(kw))
    .sort((a, b) => getArmorTierScore(b.id) - getArmorTierScore(a.id));

  return matching[0] ?? null;
}

export function getLowDurabilityItems(
  items: InventoryItem[],
  thresholdPercent = 20,
): Array<InventoryItem & { percent: number }> {
  return items
    .filter((i) => typeof i.durability === 'number' && typeof i.maxDurability === 'number' && i.maxDurability > 0)
    .map((i) => ({
      ...i,
      percent: Math.round(((i.durability ?? 0) / (i.maxDurability ?? 1)) * 100),
    }))
    .filter((i) => i.percent <= thresholdPercent);
}

export function autoRefillHotbar(
  items: InventoryItem[],
  minCount = 8,
): {
  updated: InventoryItem[];
  refilledSlots: string[];
} {
  let next = items.map((i) => ({ ...i }));
  const refilledSlots: string[] = [];

  for (let hotbarSlot = 0; hotbarSlot <= 8; hotbarSlot++) {
    const hotbarItem = next.find((i) => i.slot === hotbarSlot);
    if (!hotbarItem || hotbarItem.maxStack <= 1 || hotbarItem.count > minCount) continue;

    const needed = hotbarItem.maxStack - hotbarItem.count;
    if (needed <= 0) continue;

    const donor = next.find((i) => i.slot >= 9 && i.slot < 36 && i.id === hotbarItem.id && i.count > 0);
    if (!donor) continue;

    const transfer = Math.min(needed, donor.count);
    hotbarItem.count += transfer;
    donor.count -= transfer;
    refilledSlots.push(`${hotbarItem.name} (+${transfer})`);
  }

  next = next.filter((i) => i.count > 0);
  return { updated: next, refilledSlots };
}

