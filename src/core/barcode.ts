import { BarcodeProduct, Item } from './types';
import { CATEGORY_COLORS } from './presets';

const STORAGE_KEY = 'chuxingbao_user_barcodes_v1';

export const OFFLINE_BARCODE_DB: BarcodeProduct[] = [
  {
    barcode: '6923450657812',
    name: '氨基酸洁面乳 120ml',
    brand: '常用日化标品',
    category: 'liquid',
    dims: [16.5, 6.2, 4.8],
    massKg: 0.17,
    rigidity: 'semi',
    orientationLock: 'this_side_up',
    liquidMl: 120,
    note: '容器标注 >100ml，民航禁止随身，建议转托运或分装',
  },
  {
    barcode: '6934177712345',
    name: '10000mAh 快充充电宝',
    brand: '数码标品',
    category: 'battery',
    dims: [14.5, 7.0, 1.8],
    massKg: 0.24,
    rigidity: 'rigid',
    batteryWh: 37,
    note: '≤100Wh 仅限随身携带，严禁托运',
  },
  {
    barcode: '6934177798765',
    name: '20000mAh 笔记本充电宝',
    brand: '数码标品',
    category: 'battery',
    dims: [15.5, 7.4, 2.8],
    massKg: 0.43,
    rigidity: 'rigid',
    batteryWh: 74,
    note: '74Wh 符合民航随身规定（≤100Wh），严禁托运',
  },
  {
    barcode: '6958891200991',
    name: '大容量户外应急电源 180Wh',
    brand: '户外标品',
    category: 'battery',
    dims: [22.0, 15.0, 16.0],
    massKg: 1.9,
    rigidity: 'rigid',
    batteryWh: 180,
    note: '超过 160Wh，严禁随身登机与托运',
  },
  {
    barcode: '6901234561508',
    name: '清透防晒喷雾 150ml',
    brand: '护肤标品',
    category: 'liquid',
    dims: [18.0, 5.0, 5.0],
    massKg: 0.21,
    rigidity: 'rigid',
    orientationLock: 'this_side_up',
    liquidMl: 150,
    isAerosol: true,
    note: '压力喷雾罐，民航严禁随身；高铁单体 ≤150ml 可限量携带',
  },
  {
    barcode: '6920112200503',
    name: '旅行装防晒乳 50ml',
    brand: '护肤标品',
    category: 'liquid',
    dims: [12.0, 5.0, 3.2],
    massKg: 0.08,
    rigidity: 'semi',
    orientationLock: 'this_side_up',
    liquidMl: 50,
    note: '≤100ml，装入透明重封袋即可随身登机',
  },
  {
    barcode: '6911988012014',
    name: '隐形眼镜护理液 120ml',
    brand: '护理标品',
    category: 'liquid',
    dims: [14.0, 5.5, 5.5],
    massKg: 0.16,
    rigidity: 'semi',
    orientationLock: 'this_side_up',
    liquidMl: 120,
    note: '超过 100ml 容器上限，民航需托运',
  },
  {
    barcode: '6945012300309',
    name: '女士香水 50ml（玻璃瓶）',
    brand: '香氛标品',
    category: 'fragile',
    dims: [11.0, 6.0, 5.0],
    massKg: 0.22,
    rigidity: 'rigid',
    fragile: true,
    orientationLock: 'this_side_up',
    liquidMl: 50,
    note: '玻璃易碎需软物缓冲，≤100ml 可随身',
  },
  {
    barcode: '6970234560012',
    name: '便携修眉刀 / 小剪刀套装',
    brand: '日用标品',
    category: 'tool',
    dims: [13.0, 5.0, 1.5],
    massKg: 0.06,
    rigidity: 'rigid',
    isSharp: true,
    note: '锐器禁止随身登机，仅限托运',
  },
  {
    barcode: '6928876543210',
    name: '折叠声波电动牙刷盒',
    brand: '个护标品',
    category: 'toiletry',
    dims: [21.5, 7.2, 4.5],
    massKg: 0.28,
    rigidity: 'rigid',
    note: '内置小型锂电池，建议随身或关机防误触后托运',
  },
  {
    barcode: '6908887771231',
    name: '常备感冒退烧药盒',
    brand: '医药标品',
    category: 'other',
    dims: [12.5, 8.5, 4.5],
    massKg: 0.11,
    rigidity: 'rigid',
    note: '固体制剂随身携带最稳妥，防止托运延误',
  },
  {
    barcode: '6971122334455',
    name: '便携压缩毛巾袋（10粒）',
    brand: '旅行标品',
    category: 'toiletry',
    dims: [14.0, 10.0, 4.5],
    massKg: 0.12,
    rigidity: 'soft',
    note: '柔软可填缝，无安检限制',
  },
];

export function loadUserBarcodes(): BarcodeProduct[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveUserBarcode(product: BarcodeProduct): BarcodeProduct[] {
  const existing = loadUserBarcodes().filter((p) => p.barcode !== product.barcode);
  const next = [{ ...product, isUserSaved: true }, ...existing];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
  return next;
}

export function lookupBarcode(code: string): BarcodeProduct | undefined {
  const clean = code.trim().replace(/\s+/g, '');
  if (!clean) return undefined;
  const userDb = loadUserBarcodes();
  return userDb.find((p) => p.barcode === clean) || OFFLINE_BARCODE_DB.find((p) => p.barcode === clean);
}

export function productToItem(p: BarcodeProduct): Item {
  return {
    id: `bc-${p.barcode}-${Date.now().toString(36).slice(-4)}`,
    name: p.name,
    category: p.category,
    dims: [...p.dims] as [number, number, number],
    massKg: p.massKg,
    rigidity: p.rigidity,
    compressibilityK: p.rigidity === 'soft' ? 1.8 : p.rigidity === 'semi' ? 1.1 : 1,
    fragile: Boolean(p.fragile),
    orientationLock: p.orientationLock ?? 'none',
    accessPriority: p.category === 'battery' ? 0.95 : p.category === 'liquid' ? 0.8 : 0.5,
    liquidMl: p.liquidMl,
    isAerosol: p.isAerosol,
    batteryWh: p.batteryWh,
    isSharp: p.isSharp,
    barcode: p.barcode,
    color: CATEGORY_COLORS[p.category],
    note: p.note,
  };
}
