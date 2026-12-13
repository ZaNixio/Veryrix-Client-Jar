import type {
  DimensionId,
  DiscoveryEntry,
  EndShipStatus,
  StructureCategory,
  VerificationStatus,
} from '../types/client';

export interface Point3D {
  x: number;
  y: number;
  z: number;
  dimension: DimensionId;
}

export function calculateDistance2D(ax: number, az: number, bx: number, bz: number): number {
  return Math.round(Math.hypot(bx - ax, bz - az));
}

export function calculateDistance3D(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): number {
  return Math.round(Math.hypot(bx - ax, by - ay, bz - az));
}

export function isDuplicateDiscovery(
  existing: DiscoveryEntry[],
  candidate: Pick<DiscoveryEntry, 'category' | 'dimension' | 'x' | 'z'>,
  toleranceBlocks = 24,
): DiscoveryEntry | undefined {
  return existing.find(
    (item) =>
      item.dimension === candidate.dimension &&
      item.category === candidate.category &&
      calculateDistance2D(item.x, item.z, candidate.x, candidate.z) <= toleranceBlocks,
  );
}

export function addDiscoveryUnique(
  existing: DiscoveryEntry[],
  candidate: DiscoveryEntry,
  toleranceBlocks = 24,
): { added: boolean; entries: DiscoveryEntry[]; duplicateOf?: DiscoveryEntry } {
  const duplicate = isDuplicateDiscovery(existing, candidate, toleranceBlocks);
  if (duplicate) {
    return { added: false, entries: existing, duplicateOf: duplicate };
  }
  return { added: true, entries: [candidate, ...existing] };
}

export function isElytraAvailable(entry: DiscoveryEntry): boolean {
  if (entry.category !== 'End Ship') return false;
  const status: EndShipStatus = entry.shipStatus ?? 'Discovered';
  return status !== 'Looted' && status !== 'Elytra Collected';
}

export function findNearestUnlootedElytra(
  entries: DiscoveryEntry[],
  playerPos: Point3D,
): { entry: DiscoveryEntry; distance: number } | null {
  const candidates = entries.filter(isElytraAvailable);
  if (candidates.length === 0) return null;

  let best: { entry: DiscoveryEntry; distance: number } | null = null;
  for (const entry of candidates) {
    const distance =
      entry.dimension === playerPos.dimension
        ? calculateDistance2D(playerPos.x, playerPos.z, entry.x, entry.z)
        : calculateDistance2D(0, 0, entry.x, entry.z);
    if (
      !best ||
      (entry.verification === 'confirmed' && best.entry.verification === 'predicted' && distance < best.distance + 400) ||
      distance < best.distance
    ) {
      best = { entry, distance };
    }
  }
  return best;
}

export type FinderSortKey = 'distance' | 'newest' | 'name' | 'category';

export function filterAndSortDiscoveries(
  entries: DiscoveryEntry[],
  options: {
    query: string;
    category: StructureCategory | 'All';
    verification: VerificationStatus | 'all';
    dimension: DimensionId | 'All';
    sortBy: FinderSortKey;
    playerPos: Point3D;
  },
): Array<DiscoveryEntry & { distance: number }> {
  const normalizedQuery = options.query.trim().toLowerCase();

  const filtered = entries
    .filter((entry) => {
      if (options.category !== 'All' && entry.category !== options.category) return false;
      if (options.verification !== 'all' && entry.verification !== options.verification) return false;
      if (options.dimension !== 'All' && entry.dimension !== options.dimension) return false;

      const dist = calculateDistance2D(options.playerPos.x, options.playerPos.z, entry.x, entry.z);

      if (!normalizedQuery) return true;

      if (normalizedQuery.startsWith('<')) {
        const maxDist = Number(normalizedQuery.slice(1).trim());
        if (!Number.isNaN(maxDist)) return dist <= maxDist;
      }

      const coordText = `${entry.x} ${entry.y} ${entry.z}`;
      const lootText = (entry.lootSummary ?? []).join(' ').toLowerCase();
      return (
        entry.name.toLowerCase().includes(normalizedQuery) ||
        entry.category.toLowerCase().includes(normalizedQuery) ||
        entry.dimension.toLowerCase().includes(normalizedQuery) ||
        coordText.includes(normalizedQuery) ||
        lootText.includes(normalizedQuery) ||
        String(dist).includes(normalizedQuery)
      );
    })
    .map((entry) => ({
      ...entry,
      distance: calculateDistance2D(options.playerPos.x, options.playerPos.z, entry.x, entry.z),
    }));

  filtered.sort((a, b) => {
    switch (options.sortBy) {
      case 'distance':
        return a.distance - b.distance;
      case 'name':
        return a.name.localeCompare(b.name);
      case 'category':
        return a.category.localeCompare(b.category) || a.distance - b.distance;
      case 'newest':
      default:
        return b.discoveredAt.localeCompare(a.discoveredAt);
    }
  });

  return filtered;
}

export function parseAndMergeFinderImport(
  existing: DiscoveryEntry[],
  jsonText: string,
): { entries: DiscoveryEntry[]; addedCount: number; skippedDuplicates: number; error?: string } {
  try {
    const parsed = JSON.parse(jsonText);
    const list: unknown[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.discoveries)
        ? parsed.discoveries
        : [];

    if (!Array.isArray(list) || list.length === 0) {
      return {
        entries: existing,
        addedCount: 0,
        skippedDuplicates: 0,
        error: 'JSON does not contain any discovery records.',
      };
    }

    let current = [...existing];
    let addedCount = 0;
    let skippedDuplicates = 0;

    for (const raw of list) {
      if (!raw || typeof raw !== 'object') continue;
      const r = raw as Partial<DiscoveryEntry>;
      if (
        typeof r.name !== 'string' ||
        typeof r.category !== 'string' ||
        typeof r.x !== 'number' ||
        typeof r.z !== 'number'
      ) {
        continue;
      }

      const candidate: DiscoveryEntry = {
        id: typeof r.id === 'string' && r.id ? r.id : `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: r.name,
        category: r.category as StructureCategory,
        dimension: (r.dimension as DimensionId) || 'Overworld',
        x: Math.round(r.x),
        y: typeof r.y === 'number' ? Math.round(r.y) : 64,
        z: Math.round(r.z),
        verification: r.verification === 'predicted' ? 'predicted' : 'confirmed',
        shipStatus: r.shipStatus,
        hasElytra: r.hasElytra,
        lootSummary: Array.isArray(r.lootSummary) ? r.lootSummary : undefined,
        notes: typeof r.notes === 'string' ? r.notes : undefined,
        discoveredAt: typeof r.discoveredAt === 'string' ? r.discoveredAt : new Date().toISOString(),
        source: typeof r.source === 'string' ? r.source : 'JSON Import',
      };

      const res = addDiscoveryUnique(current, candidate);
      if (res.added) {
        current = res.entries;
        addedCount++;
      } else {
        skippedDuplicates++;
      }
    }

    return { entries: current, addedCount, skippedDuplicates };
  } catch {
    return {
      entries: existing,
      addedCount: 0,
      skippedDuplicates: 0,
      error: 'Invalid JSON syntax.',
    };
  }
}
