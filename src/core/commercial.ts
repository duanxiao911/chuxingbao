import { Item, PackPlan, Suitcase } from './types';
import { solvePacking } from './solver';

export type WorkspaceMode = 'travel' | 'ecommerce' | 'hardcase';

/**
 * B端场景一：电商履约最小外箱选箱（降低抛重运费）
 * 快递抛重公式：体积重(kg) = (L × W × H cm³) / 6000
 */
export interface ShippingCarton extends Suitcase {
  costRmb: number;
}

export const ECOMMERCE_CARTONS: ShippingCarton[] = [
  { id: 'box-s', name: '#1 小号标准箱', subtitle: '26 × 20 × 15 cm', dims: [26, 20, 15], outerDims: [27, 21, 16], maxWeightKg: 5, compartmentMode: 'single', railLossPct: 0, scene: '小件美妆/数码订单', tolerancePct: 0.02, costRmb: 1.1 },
  { id: 'box-m', name: '#2 中号电商箱', subtitle: '35 × 25 × 20 cm', dims: [35, 25, 20], outerDims: [36, 26, 21], maxWeightKg: 10, compartmentMode: 'single', railLossPct: 0, scene: '常规多SKU混合订单', tolerancePct: 0.02, costRmb: 1.8 },
  { id: 'box-l', name: '#3 大号电商箱', subtitle: '43 × 30 × 25 cm', dims: [43, 30, 25], outerDims: [44, 31, 26], maxWeightKg: 15, compartmentMode: 'single', railLossPct: 0, scene: '多件家电/礼盒混装', tolerancePct: 0.02, costRmb: 2.6 },
  { id: 'box-xl', name: '#4 加大物流箱', subtitle: '53 × 36 × 30 cm', dims: [53, 36, 30], outerDims: [54, 37, 31], maxWeightKg: 25, compartmentMode: 'single', railLossPct: 0, scene: '大宗批发/传统人工默认箱', tolerancePct: 0.02, costRmb: 3.9 },
];

export const ECOMMERCE_SAMPLE_ORDER: Item[] = [
  { id: 'ec-1', name: '护肤礼盒 A', category: 'fragile', dims: [20, 14, 8], massKg: 0.65, rigidity: 'rigid', compressibilityK: 1, fragile: true, orientationLock: 'this_side_up', accessPriority: 0.5, color: '#2563eb' },
  { id: 'ec-2', name: '蓝牙耳机盒 ×2', category: 'electronics', dims: [12, 10, 5], massKg: 0.35, rigidity: 'rigid', compressibilityK: 1, fragile: false, orientationLock: 'none', accessPriority: 0.5, color: '#0ea5e9' },
  { id: 'ec-3', name: '电动牙刷套装', category: 'toiletry', dims: [22, 8, 5], massKg: 0.32, rigidity: 'rigid', compressibilityK: 1, fragile: false, orientationLock: 'none', accessPriority: 0.5, color: '#0d9488' },
  { id: 'ec-4', name: '保湿精华瓶（易碎）', category: 'fragile', dims: [13, 6, 6], massKg: 0.25, rigidity: 'rigid', compressibilityK: 1, fragile: true, orientationLock: 'this_side_up', accessPriority: 0.6, color: '#f59e0b' },
  { id: 'ec-5', name: '便携充气颈枕', category: 'clothing', dims: [16, 12, 7], massKg: 0.18, rigidity: 'soft', compressibilityK: 1.5, fragile: false, orientationLock: 'none', accessPriority: 0.4, color: '#3b82f6' },
  { id: 'ec-6', name: '高速数据线盒', category: 'electronics', dims: [11, 8, 4], massKg: 0.15, rigidity: 'rigid', compressibilityK: 1, fragile: false, orientationLock: 'none', accessPriority: 0.5, color: '#6366f1' },
];

export interface CartonRecommendation {
  bestCarton: ShippingCarton;
  bestPlan: PackPlan;
  naiveCarton: ShippingCarton;
  bestVolWeightKg: number;
  naiveVolWeightKg: number;
  freightSavedPct: number;
  perOrderSavedRmb: number;
  allTried: Array<{ carton: ShippingCarton; fitsAll: boolean; utilizationPct: number; volWeightKg: number }>;
}

export function recommendMinimumCarton(items: Item[]): CartonRecommendation {
  const allTried = ECOMMERCE_CARTONS.map((carton) => {
    const plan = solvePacking(items, carton, 'hsr');
    const volWeightKg = Number(((carton.outerDims[0] * carton.outerDims[1] * carton.outerDims[2]) / 6000).toFixed(2));
    return {
      carton,
      plan,
      fitsAll: plan.unpacked.length === 0 && plan.validation.valid,
      utilizationPct: plan.utilizationPct,
      volWeightKg,
    };
  });

  const best = allTried.find((t) => t.fitsAll) ?? allTried[allTried.length - 1];
  const naive = allTried[allTried.length - 1]; // 传统仓储人工常选大一号保守箱

  const freightRatePerKg = 4.5; // 快递抛重估算单价 ¥4.5/kg
  const bestFee = best.volWeightKg * freightRatePerKg + best.carton.costRmb;
  const naiveFee = naive.volWeightKg * freightRatePerKg + naive.carton.costRmb;
  const perOrderSavedRmb = Math.max(0, Number((naiveFee - bestFee).toFixed(2)));
  const freightSavedPct = naiveFee > 0 ? Math.max(0, Math.round(((naiveFee - bestFee) / naiveFee) * 100)) : 0;

  return {
    bestCarton: best.carton,
    bestPlan: best.plan,
    naiveCarton: naive.carton,
    bestVolWeightKg: best.volWeightKg,
    naiveVolWeightKg: naive.volWeightKg,
    freightSavedPct,
    perOrderSavedRmb,
    allTried: allTried.map(({ carton, fitsAll, utilizationPct, volWeightKg }) => ({
      carton,
      fitsAll,
      utilizationPct,
      volWeightKg,
    })),
  };
}

/**
 * B端场景二：专业器材安全箱（Pelican 1510 级）EVA 泡棉防撞排版与 CNC 切割图生成
 */
export const PELICAN_1510_CASE: Suitcase = {
  id: 'pelican-1510',
  name: '专业器材安全箱（Pelican 1510 规格）',
  subtitle: '内径 50 × 28 × 19 cm · 强制 EVA 防撞间距',
  dims: [50, 28, 19],
  outerDims: [56, 35, 23],
  maxWeightKg: 18,
  compartmentMode: 'single',
  railLossPct: 4,
  scene: '摄影剧组 / 无人机飞手 / 精密仪器定制泡棉切割',
  tolerancePct: 0.08, // 强制 +8% 泡棉防撞隔离壁厚
};

export const HARDCASE_SAMPLE_KIT: Item[] = [
  { id: 'hc-drone', name: '折叠航拍无人机主机', category: 'fragile', dims: [21, 10, 9.5], massKg: 0.9, rigidity: 'rigid', compressibilityK: 1, fragile: true, orientationLock: 'flat_only', accessPriority: 0.8, color: '#f59e0b' },
  { id: 'hc-rc', name: '带屏遥控器', category: 'electronics', dims: [17, 13, 5.5], massKg: 0.68, rigidity: 'rigid', compressibilityK: 1, fragile: true, orientationLock: 'flat_only', accessPriority: 0.85, color: '#0ea5e9' },
  { id: 'hc-body', name: '全画幅微单机身', category: 'fragile', dims: [14, 10, 9.5], massKg: 0.72, rigidity: 'rigid', compressibilityK: 1, fragile: true, orientationLock: 'flat_only', accessPriority: 0.9, color: '#2563eb' },
  { id: 'hc-lens1', name: '24-70mm F2.8 镜头', category: 'fragile', dims: [14, 9, 9], massKg: 0.82, rigidity: 'rigid', compressibilityK: 1, fragile: true, orientationLock: 'flat_only', accessPriority: 0.7, color: '#1d4ed8' },
  { id: 'hc-bat', name: '智能飞行电池管家（3块）', category: 'battery', dims: [15, 9, 6.5], massKg: 0.85, rigidity: 'rigid', compressibilityK: 1, fragile: false, orientationLock: 'flat_only', accessPriority: 0.75, batteryWh: 77, color: '#d97706' },
  { id: 'hc-mic', name: '无线领夹麦套装', category: 'electronics', dims: [11, 7, 5], massKg: 0.25, rigidity: 'rigid', compressibilityK: 1, fragile: false, orientationLock: 'flat_only', accessPriority: 0.9, color: '#0d9488' },
];

export function exportEvaBlueprintSvg(plan: PackPlan): string {
  const [L, W] = plan.suitcase.dims;
  const scale = 14; // 1cm = 14px
  const pad = 40;
  const svgW = Math.round(L * scale + pad * 2);
  const svgH = Math.round(W * scale + pad * 2 + 54);

  const rects = plan.placements
    .map((p) => {
      const x = (pad + p.position[0] * scale).toFixed(1);
      const y = (pad + p.position[1] * scale).toFixed(1);
      const w = (p.size[0] * scale).toFixed(1);
      const h = (p.size[1] * scale).toFixed(1);
      const cx = (pad + (p.position[0] + p.size[0] / 2) * scale).toFixed(1);
      const cy = (pad + (p.position[1] + p.size[1] / 2) * scale).toFixed(1);
      return `
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#1e293b" stroke="#38bdf8" stroke-width="2" stroke-dasharray="6 3" />
      <text x="${cx}" y="${Number(cy) - 4}" fill="#f8fafc" font-size="12" font-weight="700" text-anchor="middle">${p.name}</text>
      <text x="${cx}" y="${Number(cy) + 13}" fill="#94a3b8" font-size="10" text-anchor="middle">${p.rawDims[0]}×${p.rawDims[1]}cm · 挖深 ${p.rawDims[2]}cm</text>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">
  <rect width="100%" height="100%" fill="#0f172a" />
  <text x="${pad}" y="26" fill="#38bdf8" font-size="14" font-weight="700">出行宝 ChuxingBao · EVA 防撞泡棉 CNC/激光切割排布图（${L} × ${W} cm，壁厚冗余 +${Math.round(plan.suitcase.tolerancePct * 100)}%）</text>
  <rect x="${pad}" y="${pad}" width="${L * scale}" height="${W * scale}" rx="14" fill="#0b1220" stroke="#64748b" stroke-width="2.5" />
  ${rects}
  <text x="${pad}" y="${svgH - 16}" fill="#94a3b8" font-size="11">比例：1cm = ${scale}px · 可直接导入激光切割机 / CAD 二次微调 · 生成时间：${new Date().toLocaleString()}</text>
</svg>`;
}
