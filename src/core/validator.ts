import { Placement, Suitcase, ValidationIssue, ValidationReport } from './types';

const EPS = 0.05; // 0.5mm numerical tolerance in cm

function overlapLen(a0: number, a1: number, b0: number, b1: number): number {
  return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
}

function aabbIntersectVolume(a: Placement, b: Placement): number {
  const ox = overlapLen(a.position[0], a.position[0] + a.size[0], b.position[0], b.position[0] + b.size[0]);
  const oy = overlapLen(a.position[1], a.position[1] + a.size[1], b.position[1], b.position[1] + b.size[1]);
  const oz = overlapLen(a.position[2], a.position[2] + a.size[2], b.position[2], b.position[2] + b.size[2]);
  if (ox <= EPS || oy <= EPS || oz <= EPS) return 0;
  return ox * oy * oz;
}

export function validatePlacements(placements: Placement[], suitcase: Suitcase): ValidationReport {
  const issues: ValidationIssue[] = [];
  const [L, W, H] = suitcase.dims;

  // 1. Bounds check
  for (const p of placements) {
    const [x, y, z] = p.position;
    const [dx, dy, dz] = p.size;
    if (x < -EPS || y < -EPS || z < -EPS || x + dx > L + EPS || y + dy > W + EPS || z + dz > H + EPS) {
      issues.push({
        severity: 'error',
        code: 'OUT_OF_BOUNDS',
        itemId: p.itemId,
        message: `【${p.name}】超出箱体可用边界（${L}×${W}×${H}cm）`,
      });
    }
  }

  // 2. Pairwise collision check
  for (let i = 0; i < placements.length; i++) {
    for (let j = i + 1; j < placements.length; j++) {
      const vol = aabbIntersectVolume(placements[i], placements[j]);
      if (vol > 0.25) {
        issues.push({
          severity: 'error',
          code: 'COLLISION',
          itemId: placements[i].itemId,
          message: `【${placements[i].name}】与【${placements[j].name}】发生空间穿模`,
        });
      }
    }
  }

  // 3. Support ratio & fragile load check
  let supportSum = 0;
  let supportCount = 0;

  for (const p of placements) {
    const z0 = p.position[2];
    const baseArea = p.size[0] * p.size[1];

    if (z0 <= EPS) {
      supportSum += 1;
      supportCount += 1;
    } else {
      let supportedArea = 0;
      for (const below of placements) {
        if (below.itemId === p.itemId) continue;
        const topZ = below.position[2] + below.size[2];
        if (Math.abs(topZ - z0) <= 0.35) {
          const ox = overlapLen(p.position[0], p.position[0] + p.size[0], below.position[0], below.position[0] + below.size[0]);
          const oy = overlapLen(p.position[1], p.position[1] + p.size[1], below.position[1], below.position[1] + below.size[1]);
          if (ox > EPS && oy > EPS) {
            supportedArea += ox * oy;
            if (below.fragile && p.rigidity === 'rigid' && p.massKg >= 0.45) {
              issues.push({
                severity: 'warn',
                code: 'FRAGILE_CRUSHED',
                itemId: below.itemId,
                message: `易碎品【${below.name}】上方放置了硬质重物【${p.name}】`,
              });
            }
          }
        }
      }
      const ratio = baseArea > 0 ? Math.min(1, supportedArea / baseArea) : 0;
      supportSum += ratio;
      supportCount += 1;
      if (ratio < 0.65) {
        issues.push({
          severity: 'warn',
          code: 'LOW_SUPPORT',
          itemId: p.itemId,
          message: `【${p.name}】底面支撑率仅 ${(ratio * 100).toFixed(0)}%，建议垫实或下移`,
        });
      }
    }

    // 4. Orientation lock check (this_side_up keeps raw height along Z)
    if (p.orientationLock === 'this_side_up') {
      const expectedH = p.rawDims[2];
      const tolFactor = 1.0 + suitcase.tolerancePct;
      if (p.size[2] > expectedH * tolFactor + 0.6 || Math.abs(p.size[2] - expectedH) > expectedH * 0.45) {
        issues.push({
          severity: 'warn',
          code: 'ORIENTATION_VIOLATION',
          itemId: p.itemId,
          message: `【${p.name}】要求竖放/正向放置，当前朝向可能倒置`,
        });
      }
    }
  }

  // 5. Weight & Center of Mass (toward wheel end X = L)
  let totalMass = 0;
  let mx = 0;
  let my = 0;
  let mz = 0;
  for (const p of placements) {
    const m = Math.max(0.05, p.massKg);
    totalMass += m;
    mx += (p.position[0] + p.size[0] / 2) * m;
    my += (p.position[1] + p.size[1] / 2) * m;
    mz += (p.position[2] + p.size[2] / 2) * m;
  }

  if (totalMass > suitcase.maxWeightKg + 0.01) {
    issues.push({
      severity: 'warn',
      code: 'OVERWEIGHT',
      itemId: suitcase.id,
      message: `当前总重 ${totalMass.toFixed(2)}kg，超出箱体/航司建议限重 ${suitcase.maxWeightKg}kg`,
    });
  }

  const com: [number, number, number] =
    totalMass > 0 ? [mx / totalMass, my / totalMass, mz / totalMass] : [L / 2, W / 2, H / 2];

  // Positive means COM is closer to wheel end (X = L) than center
  const comWheelBiasPct = L > 0 ? ((com[0] - L / 2) / (L / 2)) * 100 : 0;
  const avgSupportRatio = supportCount > 0 ? supportSum / supportCount : 1;

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warnCount = issues.filter((i) => i.severity === 'warn').length;

  // Score: higher is better
  const score =
    (errorCount === 0 ? 100 : 0) -
    errorCount * 40 -
    warnCount * 8 +
    avgSupportRatio * 15 +
    Math.max(-10, Math.min(12, comWheelBiasPct * 0.4));

  return {
    valid: errorCount === 0,
    errorCount,
    warnCount,
    issues,
    avgSupportRatio,
    comWheelBiasPct,
    com,
    score,
  };
}
