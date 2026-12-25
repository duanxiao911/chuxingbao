import { Item, PackPlan, Placement, Suitcase, TransportMode, UnpackedItem } from './types';
import { CATEGORY_COLORS } from './presets';
import { checkAllCompliance } from './compliance';
import { validatePlacements } from './validator';

interface WorkItem {
  item: Item;
  /** Dimensions after optional tolerance inflation & soft compression [L, W, H] */
  workDims: [number, number, number];
  rawDims: [number, number, number];
  compressedFrom?: number;
  zone: 'main' | 'left' | 'right';
}

const EPS = 0.05;

function getAllowedOrientations(wi: WorkItem): Array<[number, number, number]> {
  const [a, b, c] = wi.workDims;
  if (wi.item.orientationLock === 'this_side_up') {
    // Keep Z = c (height upright)
    return dedupDims([
      [a, b, c],
      [b, a, c],
    ]);
  }
  if (wi.item.orientationLock === 'flat_only') {
    // Keep smallest dim along Z (flat lying)
    const sorted = [a, b, c].sort((x, y) => x - y);
    const h = sorted[0];
    const [d1, d2] = [sorted[1], sorted[2]];
    return dedupDims([
      [d2, d1, h],
      [d1, d2, h],
    ]);
  }
  return dedupDims([
    [a, b, c],
    [b, a, c],
    [a, c, b],
    [c, a, b],
    [b, c, a],
    [c, b, a],
  ]);
}

function dedupDims(list: Array<[number, number, number]>): Array<[number, number, number]> {
  const seen = new Set<string>();
  const out: Array<[number, number, number]> = [];
  for (const d of list) {
    const key = d.map((v) => v.toFixed(1)).join('x');
    if (!seen.has(key)) {
      seen.add(key);
      out.push(d);
    }
  }
  return out;
}

function overlaps(
  p: [number, number, number],
  s: [number, number, number],
  other: Placement
): boolean {
  return (
    p[0] < other.position[0] + other.size[0] - EPS &&
    p[0] + s[0] > other.position[0] + EPS &&
    p[1] < other.position[1] + other.size[1] - EPS &&
    p[1] + s[1] > other.position[1] + EPS &&
    p[2] < other.position[2] + other.size[2] - EPS &&
    p[2] + s[2] > other.position[2] + EPS
  );
}

function supportRatioAt(
  pos: [number, number, number],
  size: [number, number, number],
  placed: Placement[],
  floorZ: number
): { ratio: number; restsOnFragile: boolean } {
  if (pos[2] <= floorZ + EPS) {
    return { ratio: 1, restsOnFragile: false };
  }
  const baseArea = size[0] * size[1];
  let sup = 0;
  let fragileHit = false;
  for (const other of placed) {
    const topZ = other.position[2] + other.size[2];
    if (Math.abs(topZ - pos[2]) <= 0.3) {
      const ox = Math.max(0, Math.min(pos[0] + size[0], other.position[0] + other.size[0]) - Math.max(pos[0], other.position[0]));
      const oy = Math.max(0, Math.min(pos[1] + size[1], other.position[1] + other.size[1]) - Math.max(pos[1], other.position[1]));
      if (ox > EPS && oy > EPS) {
        sup += ox * oy;
        if (other.fragile) fragileHit = true;
      }
    }
  }
  return { ratio: baseArea > 0 ? Math.min(1, sup / baseArea) : 0, restsOnFragile: fragileHit };
}

function buildWorkItems(items: Item[], suitcase: Suitcase): {
  workItems: WorkItem[];
  nestedPairs: Array<{ childName: string; hostName: string }>;
} {
  const expanded: Item[] = [];
  for (const it of items) {
    const qty = Math.max(1, it.qty ?? 1);
    if (qty === 1) {
      expanded.push(it);
    } else {
      for (let i = 0; i < qty; i++) {
        expanded.push({ ...it, id: `${it.id}-${i + 1}`, name: `${it.name} #${i + 1}`, qty: 1 });
      }
    }
  }

  // Pass 1: Nesting (socks/small soft items inside shoes/cavities)
  const hosts = expanded
    .filter((i) => (i.nestableVolumeL ?? 0) > 0.2)
    .map((i) => ({ item: i, freeL: i.nestableVolumeL ?? 0 }));
  const nestedIds = new Set<string>();
  const nestedPairs: Array<{ childName: string; hostName: string }> = [];
  const hostAddedMass = new Map<string, number>();

  for (const it of expanded) {
    if (!it.canBeNested || nestedIds.has(it.id)) continue;
    const rawL = (it.dims[0] * it.dims[1] * it.dims[2]) / 1000;
    const effL = rawL / Math.max(1, it.compressibilityK || 1);
    const host = hosts.find((h) => h.item.id !== it.id && h.freeL >= effL);
    if (host) {
      host.freeL -= effL;
      nestedIds.add(it.id);
      nestedPairs.push({ childName: it.name, hostName: host.item.name });
      hostAddedMass.set(host.item.id, (hostAddedMass.get(host.item.id) ?? 0) + it.massKg);
    }
  }

  const tol = 1 + Math.max(0, Math.min(0.08, suitcase.tolerancePct));
  const workItems: WorkItem[] = [];

  for (const it of expanded) {
    if (nestedIds.has(it.id)) continue;
    const extraMass = hostAddedMass.get(it.id) ?? 0;
    const rawDims: [number, number, number] = [it.dims[0], it.dims[1], it.dims[2]];
    let h = it.dims[2];
    let compressedFrom: number | undefined;
    if ((it.rigidity === 'soft' || it.rigidity === 'semi') && it.compressibilityK > 1.05) {
      // Compress mainly along thickness (smallest axis)
      const k = Math.min(2.6, it.compressibilityK);
      compressedFrom = rawDims[2];
      h = Math.max(2.0, rawDims[2] / k);
    }
    workItems.push({
      item: { ...it, massKg: it.massKg + extraMass },
      rawDims,
      workDims: [
        Number((rawDims[0] * tol).toFixed(2)),
        Number((rawDims[1] * tol).toFixed(2)),
        Number((h * tol).toFixed(2)),
      ],
      compressedFrom,
      zone: 'main',
    });
  }

  return { workItems, nestedPairs };
}

type OrderStrategy = 'smart_gravity' | 'volume_desc' | 'wheel_heavy' | 'access_layer';

function orderItems(list: WorkItem[], strategy: OrderStrategy): WorkItem[] {
  const arr = [...list];
  const vol = (w: WorkItem) => w.workDims[0] * w.workDims[1] * w.workDims[2];
  arr.sort((a, b) => {
    if (strategy === 'volume_desc') return vol(b) - vol(a);
    if (strategy === 'wheel_heavy') {
      const ha = a.item.massKg / Math.max(0.1, vol(a));
      const hb = b.item.massKg / Math.max(0.1, vol(b));
      return hb - ha || vol(b) - vol(a);
    }
    if (strategy === 'access_layer') {
      // Low accessPriority placed first (bottom), high accessPriority placed last (top)
      return a.item.accessPriority - b.item.accessPriority || vol(b) - vol(a);
    }
    // smart_gravity: rigid/heavy/low-access bottom first, fragile mid, high-access top, soft fills last
    const score = (w: WorkItem) => {
      let s = 0;
      if (w.item.accessPriority >= 0.85) s += 40; // placed late -> top
      else if (w.item.accessPriority >= 0.65) s += 20;
      if (w.item.fragile) s += 15;
      if (w.item.rigidity === 'soft') s += 10;
      s -= w.item.massKg * 5;
      s -= Math.min(20, vol(w) / 400);
      return s;
    };
    return score(a) - score(b);
  });
  return arr;
}

function classifyLayer(zCenter: number, H: number): Placement['layer'] {
  const r = H > 0 ? zCenter / H : 0;
  if (r < 0.36) return 'bottom';
  if (r < 0.72) return 'middle';
  return 'top';
}

function packSingleRun(
  ordered: WorkItem[],
  suitcase: Suitcase,
  strategyLabel: string
): { placements: Placement[]; unpacked: UnpackedItem[] } {
  const [L, W, H] = suitcase.dims;
  const placed: Placement[] = [];
  const unpacked: UnpackedItem[] = [];

  // Extreme points seed
  const points: Array<[number, number, number]> = [
    [L, 0, 0],
    [0, 0, 0],
  ];

  // If dual compartment mode, conceptually place left half (y: [0, W/2]) vs right half (y: [W/2, W])
  // represented via subtle divider marker in UI; solver respects full interior with wheel-end bias
  for (const wi of ordered) {
    const orientations = getAllowedOrientations(wi);
    const isHeavy = wi.item.massKg >= 0.6 && wi.item.accessPriority < 0.75;
    const isHighAccess = wi.item.accessPriority >= 0.8;

    let best: {
      pos: [number, number, number];
      size: [number, number, number];
      cost: number;
    } | null = null;

    // Candidate X/Y/Z extreme points
    const candidates: Array<[number, number, number]> = [...points, [0, 0, 0]];
    for (const p of placed) {
      candidates.push([p.position[0] + p.size[0], p.position[1], p.position[2]]);
      candidates.push([p.position[0], p.position[1] + p.size[1], p.position[2]]);
      candidates.push([p.position[0], p.position[1], p.position[2] + p.size[2]]);
    }

    for (const ori of orientations) {
      const [dx, dy, dz] = ori;
      if (dx > L + EPS || dy > W + EPS || dz > H + EPS) continue;

      // Also test wheel-flush X = L - dx
      const extraPoints: Array<[number, number, number]> = [
        [Math.max(0, L - dx), 0, 0],
        [Math.max(0, L - dx), Math.max(0, W - dy), 0],
      ];
      const allPts = [...candidates, ...extraPoints];

      for (const pt of allPts) {
        const px = Number(Math.max(0, Math.min(L - dx, pt[0])).toFixed(2));
        const py = Number(Math.max(0, Math.min(W - dy, pt[1])).toFixed(2));
        const pz = Number(Math.max(0, pt[2]).toFixed(2));
        if (pz + dz > H + EPS) continue;

        const pos: [number, number, number] = [px, py, pz];
        let collided = false;
        for (const other of placed) {
          if (overlaps(pos, ori, other)) {
            collided = true;
            break;
          }
        }
        if (collided) continue;

        const sup = supportRatioAt(pos, ori, placed, 0);
        if (pz > EPS && sup.ratio < 0.62) continue;
        // Avoid placing rigid heavy items directly on fragile items
        if (sup.restsOnFragile && wi.item.rigidity === 'rigid' && wi.item.massKg >= 0.4) continue;

        // Objective cost (lower = better)
        const wheelDist = L - (px + dx); // 0 when flush against wheel end
        let cost = 0;
        cost += pz * (isHighAccess ? 1.0 : 4.2); // lower is preferred unless high-access
        if (isHeavy) {
          cost += wheelDist * 1.4; // pull heavy items toward wheel end X = L
        } else if (isHighAccess) {
          cost += (H - (pz + dz)) * 0.9; // reward top layer for quick security access
        } else {
          cost += wheelDist * 0.25;
        }
        cost += py * 0.12;
        if (sup.restsOnFragile) cost += 25;
        if (wi.item.fragile && pz < H * 0.18 && placed.length > 1) cost += 6;
        cost += (1 - sup.ratio) * 18;

        if (!best || cost < best.cost) {
          best = { pos, size: ori, cost };
        }
      }
    }

    if (best) {
      const zCenter = best.pos[2] + best.size[2] / 2;
      const yCenter = best.pos[1] + best.size[1] / 2;
      const zone: Placement['zone'] =
        suitcase.compartmentMode === 'dual' ? (yCenter < W / 2 ? 'left' : 'right') : 'main';

      placed.push({
        step: placed.length + 1,
        itemId: wi.item.id,
        name: wi.item.name,
        category: wi.item.category,
        position: best.pos,
        size: best.size,
        rawDims: wi.rawDims,
        massKg: wi.item.massKg,
        rigidity: wi.item.rigidity,
        fragile: wi.item.fragile,
        orientationLock: wi.item.orientationLock,
        accessPriority: wi.item.accessPriority,
        color: wi.item.color || CATEGORY_COLORS[wi.item.category],
        layer: classifyLayer(zCenter, H),
        zone,
        compressedFrom: wi.compressedFrom,
      });

      points.push([best.pos[0] + best.size[0], best.pos[1], best.pos[2]]);
      points.push([best.pos[0], best.pos[1] + best.size[1], best.pos[2]]);
      points.push([best.pos[0], best.pos[1], best.pos[2] + best.size[2]]);
    } else {
      const suggestSoft = wi.item.rigidity === 'soft' ? '可开启压缩袋提升压缩率 k，或精简件数' : '建议升级更大箱型（如 24 寸）或移除部分大件';
      unpacked.push({
        itemId: wi.item.id,
        name: wi.item.name,
        dims: wi.rawDims,
        massKg: wi.item.massKg,
        reason: `当前剩余可用三维空间不足以安全容纳（含 +${Math.round(suitcase.tolerancePct * 100)}% 冗余）`,
        suggestion: suggestSoft,
      });
    }
  }

  return { placements: placed, unpacked };
}

export function solvePacking(
  items: Item[],
  suitcase: Suitcase,
  transportMode: TransportMode = 'flight_standard'
): PackPlan {
  const t0 = performance.now();
  const { workItems, nestedPairs } = buildWorkItems(items, suitcase);

  const strategies: Array<{ key: OrderStrategy; label: string }> = [
    { key: 'smart_gravity', label: '智能质心 + 快取分层' },
    { key: 'volume_desc', label: '体积降序优先（经典启发式）' },
    { key: 'wheel_heavy', label: '高密度重物靠轮端优先' },
    { key: 'access_layer', label: '安检快取分层优先' },
  ];

  let bestCandidate: {
    label: string;
    placements: Placement[];
    unpacked: UnpackedItem[];
    validation: ReturnType<typeof validatePlacements>;
    rankTuple: [number, number, number, number];
  } | null = null;

  for (const st of strategies) {
    const ordered = orderItems(workItems, st.key);
    const run = packSingleRun(ordered, suitcase, st.label);
    const validation = validatePlacements(run.placements, suitcase);
    const rankTuple: [number, number, number, number] = [
      validation.valid ? 1 : 0,
      run.placements.length,
      -validation.warnCount,
      Math.round(validation.score * 10),
    ];

    if (
      !bestCandidate ||
      rankTuple[0] > bestCandidate.rankTuple[0] ||
      (rankTuple[0] === bestCandidate.rankTuple[0] && rankTuple[1] > bestCandidate.rankTuple[1]) ||
      (rankTuple[0] === bestCandidate.rankTuple[0] &&
        rankTuple[1] === bestCandidate.rankTuple[1] &&
        rankTuple[2] > bestCandidate.rankTuple[2]) ||
      (rankTuple[0] === bestCandidate.rankTuple[0] &&
        rankTuple[1] === bestCandidate.rankTuple[1] &&
        rankTuple[2] === bestCandidate.rankTuple[2] &&
        rankTuple[3] > bestCandidate.rankTuple[3])
    ) {
      bestCandidate = {
        label: st.label,
        placements: run.placements,
        unpacked: run.unpacked,
        validation,
        rankTuple,
      };
    }
  }

  const chosen = bestCandidate!;
  const containerVolumeL = (suitcase.dims[0] * suitcase.dims[1] * suitcase.dims[2]) / 1000;
  const packedVolumeL =
    chosen.placements.reduce((acc, p) => acc + p.size[0] * p.size[1] * p.size[2], 0) / 1000;
  const totalMassKg = chosen.placements.reduce((acc, p) => acc + p.massKg, 0);
  const utilizationPct = containerVolumeL > 0 ? Math.min(99, (packedVolumeL / containerVolumeL) * 100) : 0;

  const complianceAlerts = checkAllCompliance(items, suitcase, transportMode);
  const solveTimeMs = Math.max(1, Math.round(performance.now() - t0));

  return {
    strategy: chosen.label,
    suitcase,
    placements: chosen.placements,
    unpacked: chosen.unpacked,
    nestedPairs,
    totalMassKg,
    packedVolumeL,
    containerVolumeL,
    utilizationPct,
    validation: chosen.validation,
    solveTimeMs,
    candidatesEvaluated: strategies.length,
    complianceAlerts,
  };
}
