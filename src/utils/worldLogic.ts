import type { ChunkRecord, DimensionId, PortalNode } from '../types/client';

export function coordsToChunk(x: number, z: number): { cx: number; cz: number } {
  return {
    cx: Math.floor(x / 16),
    cz: Math.floor(z / 16),
  };
}

export function makeChunkKey(dimension: DimensionId, cx: number, cz: number): string {
  return `${dimension}:${cx},${cz}`;
}

export function addExploredChunkUnique(
  history: ChunkRecord[],
  candidate: Omit<ChunkRecord, 'key'>,
): { added: boolean; history: ChunkRecord[] } {
  const key = makeChunkKey(candidate.dimension, candidate.cx, candidate.cz);
  if (history.some((c) => c.key === key)) {
    return { added: false, history };
  }
  return {
    added: true,
    history: [{ ...candidate, key }, ...history],
  };
}

export function calculatePortalPartnerCoords(
  x: number,
  y: number,
  z: number,
  fromDimension: 'Overworld' | 'Nether',
): { dimension: 'Overworld' | 'Nether'; x: number; y: number; z: number } {
  if (fromDimension === 'Overworld') {
    return {
      dimension: 'Nether',
      x: Math.round(x / 8),
      y: Math.min(120, Math.max(8, Math.round(y))),
      z: Math.round(z / 8),
    };
  }
  return {
    dimension: 'Overworld',
    x: Math.round(x * 8),
    y: Math.round(y),
    z: Math.round(z * 8),
  };
}

export function autoLinkPortals(portals: PortalNode[]): PortalNode[] {
  const overworldPortals = portals.filter((p) => p.dimension === 'Overworld');
  const netherPortals = portals.filter((p) => p.dimension === 'Nether');

  return portals.map((portal) => {
    if (portal.dimension === 'Overworld') {
      const idealX = portal.x / 8;
      const idealZ = portal.z / 8;
      let best: PortalNode | undefined;
      let bestDist = Infinity;
      for (const np of netherPortals) {
        const d = Math.hypot(np.x - idealX, np.z - idealZ);
        if (d <= 128 && d < bestDist) {
          best = np;
          bestDist = d;
        }
      }
      return { ...portal, linkedPortalId: best?.id };
    } else {
      const idealX = portal.x * 8;
      const idealZ = portal.z * 8;
      let best: PortalNode | undefined;
      let bestDist = Infinity;
      for (const op of overworldPortals) {
        const d = Math.hypot(op.x - idealX, op.z - idealZ);
        if (d <= 1024 && d < bestDist) {
          best = op;
          bestDist = d;
        }
      }
      return { ...portal, linkedPortalId: best?.id };
    }
  });
}

export function calculateCompassBearing(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  playerYawDeg: number,
): {
  distance: number;
  bearingDeg: number;
  relativeDeg: number;
  cardinal: string;
} {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const distance = Math.round(Math.hypot(dx, dz));

  // Minecraft-like yaw: 0 = South (+Z), 90 = West (-X), 180 = North (-Z), 270 = East (+X)
  // Using standard screen/compass bearing: 0 = North (-Z), 90 = East (+X), 180 = South (+Z), 270 = West (-X)
  const rad = Math.atan2(dx, -dz);
  const bearingDeg = ((rad * 180) / Math.PI + 360) % 360;
  const relativeDeg = ((bearingDeg - playerYawDeg + 540) % 360) - 180;

  const cardinals = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const cardinal = cardinals[Math.round(bearingDeg / 45) % 8];

  return {
    distance,
    bearingDeg: Math.round(bearingDeg),
    relativeDeg: Math.round(relativeDeg),
    cardinal,
  };
}

export function simulateProjectileArc(options: {
  velocity: number;
  pitchDeg: number;
  gravity: number;
  drag: number;
  steps?: number;
}): Array<{ x: number; y: number }> {
  const steps = options.steps ?? 36;
  const rad = (options.pitchDeg * Math.PI) / 180;
  let vx = Math.cos(rad) * options.velocity;
  let vy = Math.sin(rad) * options.velocity;
  let x = 0;
  let y = 1.62; // player eye height
  const points: Array<{ x: number; y: number }> = [{ x, y }];

  for (let i = 0; i < steps; i++) {
    x += vx;
    y += vy;
    vx *= options.drag;
    vy = vy * options.drag - options.gravity;
    points.push({ x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) });
    if (y <= 0) break;
  }

  return points;
}
