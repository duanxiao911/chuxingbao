import { Item, Suitcase, TransportMode } from './types';

export const CATEGORY_COLORS: Record<Item['category'], string> = {
  clothing: '#3b82f6',
  shoes: '#1e3a8a',
  electronics: '#0ea5e9',
  toiletry: '#0d9488',
  liquid: '#14b8a6',
  battery: '#f59e0b',
  document: '#6366f1',
  tool: '#64748b',
  fragile: '#d97706',
  other: '#475569',
};

export const SUITCASES: Suitcase[] = [
  {
    id: 'carryon-20-std',
    name: '20 寸标准登机箱',
    subtitle: '55 × 40 × 20 cm（主流全服务航司）',
    dims: [50, 34, 21],
    outerDims: [55, 40, 20],
    maxWeightKg: 7,
    compartmentMode: 'dual',
    railLossPct: 12,
    scene: '2–5 天出差 / 寒假轻装返乡 / 高铁自由行',
    tolerancePct: 0.04,
  },
  {
    id: 'carryon-20-budget',
    name: '20 寸廉航严苛箱',
    subtitle: '50 × 35 × 20 cm · 5 kg 限重',
    dims: [46, 31, 18.5],
    outerDims: [50, 35, 20],
    maxWeightKg: 5,
    compartmentMode: 'single',
    railLossPct: 11,
    scene: '春秋 / 亚航等低成本航司随身行李',
    tolerancePct: 0.04,
  },
  {
    id: 'checked-24',
    name: '24 寸托运拉杆箱',
    subtitle: '65 × 43 × 26 cm · 20 kg 限重',
    dims: [60, 41, 25],
    outerDims: [65, 43, 26],
    maxWeightKg: 20,
    compartmentMode: 'dual',
    railLossPct: 10,
    scene: '5–10 天国内长途 / 携液态护肤品必选',
    tolerancePct: 0.04,
  },
  {
    id: 'checked-28',
    name: '28 寸长途托运箱',
    subtitle: '75 × 50 × 30 cm · 23 kg 限重',
    dims: [70, 47, 29],
    outerDims: [75, 50, 30],
    maxWeightKg: 23,
    compartmentMode: 'dual',
    railLossPct: 9,
    scene: '寒暑假搬家返校 / 银发长途 / 家庭合装',
    tolerancePct: 0.04,
  },
  {
    id: 'backpack-28l',
    name: '通勤双肩包（28L）',
    subtitle: '45 × 32 × 16 cm · 免托运快取',
    dims: [43, 30, 15],
    outerDims: [45, 32, 16],
    maxWeightKg: 6,
    compartmentMode: 'single',
    railLossPct: 6,
    scene: '1–2 天高铁短途 / 登机随身电脑包',
    tolerancePct: 0.03,
  },
];

export const TRANSPORT_LABELS: Record<TransportMode, { name: string; desc: string; limitNote: string }> = {
  flight_standard: {
    name: '国内民航（全服务）',
    desc: '国航 / 东航 / 南航等主流航司',
    limitNote: '随身单件 ≤7kg，三围 ≤55×40×20cm；液体 ≤100ml；充电宝 ≤100Wh 仅随身',
  },
  flight_budget: {
    name: '国内民航（低成本）',
    desc: '春秋等廉航随身限额更严',
    limitNote: '随身通常 ≤5–7kg，部分不含免费托运额；超重现场补买极贵',
  },
  hsr: {
    name: '中国高铁（12306）',
    desc: '复兴号 / 和谐号动车组',
    limitNote: '成人限重 20kg，长宽高之和 ≤130cm；压力喷雾单体 ≤150ml 累计 ≤600ml',
  },
  metro: {
    name: '城市地铁',
    desc: '日常通勤 / 机场高铁接驳',
    limitNote: '严禁易燃易爆压力罐、超长尖锐物品；高峰建议双肩包或 20 寸箱',
  },
};

export interface TripTemplate {
  id: string;
  name: string;
  tag: string;
  suitcaseId: string;
  mode: TransportMode;
  desc: string;
  items: Item[];
}

export const TRIP_TEMPLATES: TripTemplate[] = [
  {
    id: 'student-home',
    name: '大学生寒假返乡（3–7天）',
    tag: '推荐演示',
    suitcaseId: 'carryon-20-std',
    mode: 'flight_standard',
    desc: '含笔记本、运动鞋（内嵌袜子）、充电宝与超标洗面奶触发合规预警',
    items: [
      { id: 'stu-shoes', name: '运动鞋（1双）', category: 'shoes', dims: [28, 18, 11], massKg: 0.9, rigidity: 'semi', compressibilityK: 1.05, fragile: false, orientationLock: 'flat_only', accessPriority: 0.2, nestableVolumeL: 1.2, color: '#1e3a8a' },
      { id: 'stu-socks', name: '棉袜 ×4 + 内衣袋', category: 'clothing', dims: [16, 12, 7], massKg: 0.25, rigidity: 'soft', compressibilityK: 1.8, fragile: false, orientationLock: 'none', accessPriority: 0.3, canBeNested: true, color: '#60a5fa' },
      { id: 'stu-laptop', name: '14寸笔记本电脑', category: 'electronics', dims: [32, 23, 2.5], massKg: 1.5, rigidity: 'rigid', compressibilityK: 1, fragile: true, orientationLock: 'flat_only', accessPriority: 1.0, color: '#0ea5e9' },
      { id: 'stu-hoodie', name: '加厚卫衣 ×2', category: 'clothing', dims: [30, 22, 10], massKg: 1.0, rigidity: 'soft', compressibilityK: 1.9, fragile: false, orientationLock: 'none', accessPriority: 0.4, color: '#3b82f6' },
      { id: 'stu-pants', name: '牛仔裤 + 休闲裤', category: 'clothing', dims: [28, 21, 8], massKg: 0.85, rigidity: 'soft', compressibilityK: 1.6, fragile: false, orientationLock: 'none', accessPriority: 0.4, color: '#2563eb' },
      { id: 'stu-wash', name: '洗漱收纳包', category: 'toiletry', dims: [19, 12, 9], massKg: 0.45, rigidity: 'semi', compressibilityK: 1.15, fragile: false, orientationLock: 'this_side_up', accessPriority: 0.7, color: '#0d9488' },
      { id: 'stu-cleanser', name: '氨基酸洁面乳 120ml', category: 'liquid', dims: [16.5, 6.2, 4.8], massKg: 0.17, rigidity: 'semi', compressibilityK: 1.0, fragile: false, orientationLock: 'this_side_up', accessPriority: 0.75, liquidMl: 120, barcode: '6923450657812', color: '#14b8a6' },
      { id: 'stu-pb', name: '10000mAh 充电宝', category: 'battery', dims: [14.5, 7, 1.8], massKg: 0.24, rigidity: 'rigid', compressibilityK: 1, fragile: false, orientationLock: 'none', accessPriority: 0.95, batteryWh: 37, barcode: '6934177712345', color: '#f59e0b' },
      { id: 'stu-charger', name: '充电器与数据线盒', category: 'electronics', dims: [14, 9, 6], massKg: 0.35, rigidity: 'rigid', compressibilityK: 1, fragile: false, orientationLock: 'none', accessPriority: 0.8, color: '#38bdf8' },
      { id: 'stu-cam', name: '微单相机包（易碎）', category: 'fragile', dims: [18, 13, 12], massKg: 0.75, rigidity: 'semi', compressibilityK: 1, fragile: true, orientationLock: 'flat_only', accessPriority: 0.85, color: '#d97706' },
      { id: 'stu-docs', name: '身份证/学生证文件袋', category: 'document', dims: [23, 16, 1.5], massKg: 0.12, rigidity: 'rigid', compressibilityK: 1, fragile: false, orientationLock: 'flat_only', accessPriority: 1.0, color: '#6366f1' },
    ],
  },
  {
    id: 'biz-3d',
    name: '3 天商务出差（免托运）',
    tag: '高频商旅',
    suitcaseId: 'carryon-20-std',
    mode: 'flight_standard',
    desc: '西装衬衫、电脑与 100ml 内分装洗漱，全流程免排队托运',
    items: [
      { id: 'biz-laptop', name: '14寸办公笔记本', category: 'electronics', dims: [32, 23, 2.5], massKg: 1.45, rigidity: 'rigid', compressibilityK: 1, fragile: true, orientationLock: 'flat_only', accessPriority: 1.0, color: '#0ea5e9' },
      { id: 'biz-shirts', name: '免烫衬衫 ×3', category: 'clothing', dims: [30, 22, 6.5], massKg: 0.75, rigidity: 'soft', compressibilityK: 1.5, fragile: false, orientationLock: 'flat_only', accessPriority: 0.5, color: '#3b82f6' },
      { id: 'biz-suit', name: '折叠西装外套', category: 'clothing', dims: [34, 24, 7], massKg: 0.8, rigidity: 'soft', compressibilityK: 1.4, fragile: false, orientationLock: 'flat_only', accessPriority: 0.5, color: '#2563eb' },
      { id: 'biz-trousers', name: '西裤 ×2', category: 'clothing', dims: [28, 22, 5.5], massKg: 0.6, rigidity: 'soft', compressibilityK: 1.6, fragile: false, orientationLock: 'none', accessPriority: 0.4, color: '#60a5fa' },
      { id: 'biz-shoes', name: '乐福皮鞋（配鞋袋）', category: 'shoes', dims: [28, 17, 10], massKg: 0.85, rigidity: 'rigid', compressibilityK: 1, fragile: false, orientationLock: 'flat_only', accessPriority: 0.2, nestableVolumeL: 1.0, color: '#1e3a8a' },
      { id: 'biz-socks', name: '商务袜 ×3', category: 'clothing', dims: [12, 9, 5], massKg: 0.15, rigidity: 'soft', compressibilityK: 1.9, fragile: false, orientationLock: 'none', accessPriority: 0.3, canBeNested: true, color: '#93c5fd' },
      { id: 'biz-pb', name: '10000mAh 磁吸充电宝', category: 'battery', dims: [11, 7, 1.8], massKg: 0.22, rigidity: 'rigid', compressibilityK: 1, fragile: false, orientationLock: 'none', accessPriority: 0.95, batteryWh: 37, color: '#f59e0b' },
      { id: 'biz-toil', name: '100ml 分装透明洗漱袋', category: 'liquid', dims: [18, 11, 5], massKg: 0.3, rigidity: 'semi', compressibilityK: 1.1, fragile: false, orientationLock: 'this_side_up', accessPriority: 0.9, liquidMl: 80, color: '#14b8a6' },
      { id: 'biz-charger', name: '氮化镓快充套装', category: 'electronics', dims: [13, 8, 5], massKg: 0.28, rigidity: 'rigid', compressibilityK: 1, fragile: false, orientationLock: 'none', accessPriority: 0.85, color: '#38bdf8' },
    ],
  },
  {
    id: 'senior-leisure',
    name: '银发休闲定制游（24寸托运）',
    tag: '携程定制范例',
    suitcaseId: 'checked-24',
    mode: 'hsr',
    desc: '结合你提供的携程银发定制思路：轻便平底鞋、常备药盒、保温杯与养生服饰',
    items: [
      { id: 'sr-shoes', name: '轻便健步鞋', category: 'shoes', dims: [28, 18, 11], massKg: 0.75, rigidity: 'semi', compressibilityK: 1.05, fragile: false, orientationLock: 'flat_only', accessPriority: 0.25, nestableVolumeL: 1.1, color: '#1e3a8a' },
      { id: 'sr-socks', name: '纯棉袜 ×5', category: 'clothing', dims: [14, 10, 6], massKg: 0.2, rigidity: 'soft', compressibilityK: 1.9, fragile: false, orientationLock: 'none', accessPriority: 0.3, canBeNested: true, color: '#93c5fd' },
      { id: 'sr-jacket', name: '轻量羽绒服', category: 'clothing', dims: [34, 24, 13], massKg: 0.65, rigidity: 'soft', compressibilityK: 2.4, fragile: false, orientationLock: 'none', accessPriority: 0.6, color: '#3b82f6' },
      { id: 'sr-clothes', name: '换洗针织衫与长裤', category: 'clothing', dims: [33, 25, 11], massKg: 1.6, rigidity: 'soft', compressibilityK: 1.8, fragile: false, orientationLock: 'none', accessPriority: 0.4, color: '#2563eb' },
      { id: 'sr-med', name: '慢性病分装药盒（7日）', category: 'fragile', dims: [20, 12, 6], massKg: 0.38, rigidity: 'rigid', compressibilityK: 1, fragile: true, orientationLock: 'flat_only', accessPriority: 0.98, color: '#d97706' },
      { id: 'sr-bp', name: '便携腕式血压计', category: 'fragile', dims: [15, 11, 9], massKg: 0.42, rigidity: 'rigid', compressibilityK: 1, fragile: true, orientationLock: 'flat_only', accessPriority: 0.85, color: '#f59e0b' },
      { id: 'sr-cup', name: '316 保温杯 500ml', category: 'other', dims: [23, 7.5, 7.5], massKg: 0.35, rigidity: 'rigid', compressibilityK: 1, fragile: false, orientationLock: 'this_side_up', accessPriority: 0.9, color: '#64748b' },
      { id: 'sr-toil', name: '润肤乳 150ml + 洗漱包', category: 'liquid', dims: [20, 13, 8], massKg: 0.45, rigidity: 'semi', compressibilityK: 1.1, fragile: false, orientationLock: 'this_side_up', accessPriority: 0.7, liquidMl: 150, color: '#14b8a6' },
      { id: 'sr-umbrella', name: '轻便防滑折叠伞', category: 'other', dims: [26, 6, 6], massKg: 0.32, rigidity: 'rigid', compressibilityK: 1, fragile: false, orientationLock: 'none', accessPriority: 0.8, color: '#475569' },
    ],
  },
];
