import { Item } from './types';
import { CityWeatherForecast, DailyWeather } from './weather';

export type GarmentSlot = 'outer' | 'top' | 'bottom' | 'shoes' | 'accessory';
export type ColorFamily = 'neutral_light' | 'neutral_dark' | 'earth' | 'blue_denim' | 'accent_warm' | 'accent_cool';
export type FitSilhouette = 'slim' | 'regular' | 'oversized';
export type StyleVibe = 'clean_fit' | 'old_money' | 'smart_casual' | 'outdoor_urban' | 'resort_relaxed';

export interface WardrobeGarment {
  id: string;
  name: string;
  slot: GarmentSlot;
  colorName: string;
  colorHex: string;
  colorFamily: ColorFamily;
  silhouette: FitSilhouette;
  vibe: StyleVibe;
  /** 适宜穿着温度区间 [minC, maxC] */
  tempRange: [number, number];
  /** 保暖系数 1(轻薄) ~ 5(重保暖) */
  warmth: number;
  waterResistant?: boolean;
  /** 折叠后装箱三围 cm */
  dims: [number, number, number];
  massKg: number;
  compressibilityK: number;
  imageUrl?: string;
  isUserUploaded?: boolean;
}

export interface DailyOutfitPlan {
  dayLabel: string;
  date: string;
  weather: DailyWeather;
  title: string;
  vibeLabel: string;
  colorPalette: Array<{ name: string; hex: string }>;
  colorHarmonyScore: number; // 0..100
  harmonyRule: string;
  silhouetteNote: string;
  stylistComment: string;
  garments: WardrobeGarment[];
}

export interface CapsuleStylingResult {
  city: string;
  targetStyle: StyleVibe;
  outfits: DailyOutfitPlan[];
  /** 去重后的胶囊衣橱单品（直接可转为 3D 装箱 Item） */
  uniqueGarments: WardrobeGarment[];
  reuseSavedCount: number;
  aiStylistSummary?: string;
  usedRealAi: boolean;
}

export const STYLE_VIBE_LABELS: Record<StyleVibe, { name: string; desc: string }> = {
  clean_fit: { name: 'Clean Fit 极简利落', desc: '低饱和中性色 + 上宽下直，耐看显比例' },
  old_money: { name: '静奢老钱 / 知识分子风', desc: '燕麦/藏青/驼色顺色叠穿，松弛高级' },
  smart_casual: { name: '轻商务都市通勤', desc: '挺括轮廓 + 质感针织，出差见客两不误' },
  outdoor_urban: { name: '山系 Urban Outdoor', desc: '防风冲锋衣 + 机能叠穿，温差雨天最优' },
  resort_relaxed: { name: '松弛感度假风', desc: '浅色透气棉麻 + 明快点缀，上镜出片' },
};

const STORAGE_KEY = 'chuxingbao_wardrobe_v1';

/** 预置一套真实高审美的个人胶囊衣柜示例（用户可拍照添加自己的衣服或删除替换） */
export const DEFAULT_WARDROBE: WardrobeGarment[] = [
  {
    id: 'w-coat-camel',
    name: '驼色双面呢大衣',
    slot: 'outer',
    colorName: '经典驼',
    colorHex: '#b68d65',
    colorFamily: 'earth',
    silhouette: 'oversized',
    vibe: 'old_money',
    tempRange: [-2, 14],
    warmth: 4,
    dims: [34, 24, 9],
    massKg: 1.15,
    compressibilityK: 1.5,
  },
  {
    id: 'w-shell-navy',
    name: '藏青防风软壳冲锋衣',
    slot: 'outer',
    colorName: '深藏青',
    colorHex: '#1e3a5f',
    colorFamily: 'neutral_dark',
    silhouette: 'regular',
    vibe: 'outdoor_urban',
    tempRange: [2, 18],
    warmth: 3,
    waterResistant: true,
    dims: [28, 20, 7],
    massKg: 0.62,
    compressibilityK: 1.9,
  },
  {
    id: 'w-down-ivory',
    name: '米白轻量立领羽绒服',
    slot: 'outer',
    colorName: '暖米白',
    colorHex: '#e7e2d8',
    colorFamily: 'neutral_light',
    silhouette: 'oversized',
    vibe: 'clean_fit',
    tempRange: [-15, 10],
    warmth: 5,
    waterResistant: true,
    dims: [32, 22, 12],
    massKg: 0.68,
    compressibilityK: 2.5,
  },
  {
    id: 'w-blazer-charcoal',
    name: '炭灰微廓西装外套',
    slot: 'outer',
    colorName: '炭灰色',
    colorHex: '#374151',
    colorFamily: 'neutral_dark',
    silhouette: 'regular',
    vibe: 'smart_casual',
    tempRange: [10, 22],
    warmth: 2,
    dims: [33, 24, 6.5],
    massKg: 0.72,
    compressibilityK: 1.4,
  },
  {
    id: 'w-knit-oat',
    name: '燕麦色美利奴针织衫',
    slot: 'top',
    colorName: '燕麦浅杏',
    colorHex: '#d8cbb8',
    colorFamily: 'earth',
    silhouette: 'regular',
    vibe: 'old_money',
    tempRange: [4, 19],
    warmth: 3,
    dims: [26, 20, 5.5],
    massKg: 0.36,
    compressibilityK: 1.8,
  },
  {
    id: 'w-shirt-blue',
    name: '雾霾蓝牛津纺衬衫',
    slot: 'top',
    colorName: '雾霾蓝',
    colorHex: '#7fa1c3',
    colorFamily: 'accent_cool',
    silhouette: 'regular',
    vibe: 'smart_casual',
    tempRange: [12, 26],
    warmth: 2,
    dims: [26, 20, 3.5],
    massKg: 0.25,
    compressibilityK: 1.6,
  },
  {
    id: 'w-tee-white',
    name: '重磅纯白打底长袖 T 恤',
    slot: 'top',
    colorName: '纯净白',
    colorHex: '#f1f5f9',
    colorFamily: 'neutral_light',
    silhouette: 'slim',
    vibe: 'clean_fit',
    tempRange: [14, 30],
    warmth: 1,
    dims: [24, 18, 3],
    massKg: 0.22,
    compressibilityK: 1.9,
  },
  {
    id: 'w-knit-burgundy',
    name: '安可拉红半高领羊毛衫',
    slot: 'top',
    colorName: '安可拉红',
    colorHex: '#7f1d1d',
    colorFamily: 'accent_warm',
    silhouette: 'slim',
    vibe: 'old_money',
    tempRange: [-5, 16],
    warmth: 3,
    dims: [25, 19, 5],
    massKg: 0.34,
    compressibilityK: 1.8,
  },
  {
    id: 'w-pants-denim',
    name: '复古靛蓝直筒牛仔裤',
    slot: 'bottom',
    colorName: '深靛蓝',
    colorHex: '#2c4268',
    colorFamily: 'blue_denim',
    silhouette: 'regular',
    vibe: 'clean_fit',
    tempRange: [2, 24],
    warmth: 2,
    dims: [28, 21, 5],
    massKg: 0.56,
    compressibilityK: 1.5,
  },
  {
    id: 'w-pants-wool',
    name: '深咖垂感羊毛直筒西裤',
    slot: 'bottom',
    colorName: '美拉德深咖',
    colorHex: '#4b3629',
    colorFamily: 'earth',
    silhouette: 'regular',
    vibe: 'old_money',
    tempRange: [-4, 18],
    warmth: 3,
    dims: [28, 21, 5.2],
    massKg: 0.48,
    compressibilityK: 1.6,
  },
  {
    id: 'w-pants-cream',
    name: '米白棉麻阔腿休闲裤',
    slot: 'bottom',
    colorName: '奶油白',
    colorHex: '#ede9df',
    colorFamily: 'neutral_light',
    silhouette: 'oversized',
    vibe: 'resort_relaxed',
    tempRange: [16, 32],
    warmth: 1,
    dims: [27, 20, 4],
    massKg: 0.35,
    compressibilityK: 1.8,
  },
  {
    id: 'w-shoes-loafer',
    name: '深棕厚底德比/乐福鞋',
    slot: 'shoes',
    colorName: '深栗棕',
    colorHex: '#3f2a1d',
    colorFamily: 'earth',
    silhouette: 'regular',
    vibe: 'old_money',
    tempRange: [-2, 24],
    warmth: 3,
    waterResistant: true,
    dims: [28, 17, 10],
    massKg: 0.82,
    compressibilityK: 1.0,
  },
  {
    id: 'w-shoes-sneaker',
    name: '德训白灰复古板鞋',
    slot: 'shoes',
    colorName: '复古白灰',
    colorHex: '#cbd5e1',
    colorFamily: 'neutral_light',
    silhouette: 'regular',
    vibe: 'clean_fit',
    tempRange: [5, 30],
    warmth: 2,
    dims: [28, 18, 11],
    massKg: 0.78,
    compressibilityK: 1.05,
  },
  {
    id: 'w-acc-scarf',
    name: '灰驼格纹羊绒围巾',
    slot: 'accessory',
    colorName: '浅灰驼',
    colorHex: '#a89f91',
    colorFamily: 'earth',
    silhouette: 'regular',
    vibe: 'old_money',
    tempRange: [-18, 12],
    warmth: 2,
    dims: [20, 14, 4.5],
    massKg: 0.22,
    compressibilityK: 2.2,
  },
];

export function loadWardrobe(): WardrobeGarment[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_WARDROBE;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_WARDROBE;
  } catch {
    return DEFAULT_WARDROBE;
  }
}

export function saveWardrobe(items: WardrobeGarment[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore quota issues
  }
}

/**
 * 核心审美配色矩阵（Color Harmony Engine）：
 * 拒绝随机拼凑，依据真实服装色彩学打分：
 * - 美拉德/大地同色系顺色（earth + earth + neutral_light）=> 高级顺色（96分）
 * - Clean Fit 中性色 + 丹宁/低饱和冷点缀（neutral + blue_denim / accent_cool）=> 清爽耐看（93分）
 * - 经典静奢点缀（neutral_dark + earth + accent_warm）=> 克制聚焦（92分）
 * - 强冲突扣分：accent_warm + accent_cool 同时出现 => 色彩打架（扣 28 分）
 * - 全身超过 3 种高差异色系 => 杂乱扣分
 */
export function scoreOutfitAesthetics(
  garments: WardrobeGarment[],
  targetVibe: StyleVibe,
  weather: DailyWeather
): { score: number; harmonyRule: string; silhouetteNote: string } {
  const families = garments.map((g) => g.colorFamily);
  const uniqueFamilies = new Set(families);
  let score = 78;
  let harmonyRule = '中性基础百搭配色';

  const hasWarmAccent = uniqueFamilies.has('accent_warm');
  const hasCoolAccent = uniqueFamilies.has('accent_cool');
  const hasEarth = uniqueFamilies.has('earth');
  const hasLight = uniqueFamilies.has('neutral_light');
  const hasDark = uniqueFamilies.has('neutral_dark');
  const hasDenim = uniqueFamilies.has('blue_denim');

  if (hasWarmAccent && hasCoolAccent) {
    score -= 28;
    harmonyRule = '冷暖强点缀冲突（已尽量规避）';
  } else if (hasEarth && (hasLight || hasDark) && !hasCoolAccent) {
    score += 17;
    harmonyRule = hasWarmAccent ? '美拉德大地色 + 安可拉红克制点睛' : '经典大地同色系顺色（静奢高级感）';
  } else if (hasDenim && (hasLight || hasDark || hasCoolAccent)) {
    score += 15;
    harmonyRule = 'Clean Fit 中性灰白 × 靛蓝丹宁清爽公式';
  } else if (uniqueFamilies.size <= 2) {
    score += 13;
    harmonyRule = '极简双色呼应（不超三色原则）';
  }

  if (uniqueFamilies.size > 3) {
    score -= 10;
  }

  // Silhouette proportion balance (上宽下直/修身 or 外挺括内贴身)
  const outer = garments.find((g) => g.slot === 'outer');
  const top = garments.find((g) => g.slot === 'top');
  const bottom = garments.find((g) => g.slot === 'bottom');
  let silhouetteNote = '标准直筒利落比例';

  if (outer?.silhouette === 'oversized' && bottom?.silhouette === 'oversized') {
    score -= 12;
    silhouetteNote = '外松内松略显拖沓（建议卷袖/收腰）';
  } else if (outer?.silhouette === 'oversized' && (bottom?.silhouette === 'regular' || top?.silhouette === 'slim')) {
    score += 7;
    silhouetteNote = '外廓内收（松弛有度，显高显利落）';
  } else if (top?.silhouette === 'slim' && bottom?.silhouette === 'oversized') {
    score += 7;
    silhouetteNote = '上紧下宽黄金 3:7 比例';
  }

  // Style consistency bonus
  const vibeHits = garments.filter((g) => g.vibe === targetVibe).length;
  score += Math.min(6, vibeHits * 2);

  // Weather suitability check
  const avg = (weather.tempMin + weather.tempMax) / 2;
  const needOuter = avg <= 19 || weather.tempMax - weather.tempMin >= 9;
  if (needOuter && outer) {
    if (avg <= outer.tempRange[1] + 2 && avg >= outer.tempRange[0] - 4) score += 4;
    else score -= 14;
  }
  if ((weather.condition === 'rainy' || weather.condition === 'snowy') && outer?.waterResistant) {
    score += 6;
  }
  if ((weather.condition === 'rainy' || weather.condition === 'snowy') && garments.some((g) => g.slot === 'shoes' && g.colorFamily === 'neutral_light')) {
    score -= 9; // 下雨天尽量避免小白鞋脏污
  }

  return {
    score: Math.max(55, Math.min(99, Math.round(score))),
    harmonyRule,
    silhouetteNote,
  };
}

/**
 * 胶囊美学穿搭引擎：
 * 1. 只从用户真实衣柜中选择单品；
 * 2. 强制遵守气候温区与降雨防风约束；
 * 3. 在满足高审美配色与比例的前提下，优先复用外套与鞋履（打造真正省箱内空间的旅行胶囊衣橱！）。
 */
export function generateAestheticOutfits(
  wardrobe: WardrobeGarment[],
  forecast: CityWeatherForecast,
  targetStyle: StyleVibe
): CapsuleStylingResult {
  const outers = wardrobe.filter((g) => g.slot === 'outer');
  const tops = wardrobe.filter((g) => g.slot === 'top');
  const bottoms = wardrobe.filter((g) => g.slot === 'bottom');
  const shoesList = wardrobe.filter((g) => g.slot === 'shoes');
  const accessories = wardrobe.filter((g) => g.slot === 'accessory');

  const usedOuterIds = new Set<string>();
  const usedBottomIds = new Set<string>();
  const usedShoesIds = new Set<string>();
  const prevTopIds: string[] = [];

  const outfits: DailyOutfitPlan[] = forecast.days.map((day, dayIdx) => {
    const avg = (day.tempMin + day.tempMax) / 2;
    const needOuter = avg <= 19 || day.tempMax - day.tempMin >= 9 || day.condition === 'rainy';
    const needScarf = day.tempMin <= 6;

    const candidateOuters: Array<WardrobeGarment | null> = needOuter && outers.length > 0 ? outers : [null];
    const candidateTops = tops.length > 0 ? tops : [null];
    const candidateBottoms = bottoms.length > 0 ? bottoms : [null];
    const candidateShoes = shoesList.length > 0 ? shoesList : [null];

    let bestCombo: {
      garments: WardrobeGarment[];
      score: number;
      harmonyRule: string;
      silhouetteNote: string;
      totalRank: number;
    } | null = null;

    for (const o of candidateOuters) {
      for (const t of candidateTops) {
        for (const b of candidateBottoms) {
          for (const sh of candidateShoes) {
            const picked = [o, t, b, sh].filter((x): x is WardrobeGarment => Boolean(x));
            if (needScarf && accessories.length > 0) {
              picked.push(accessories[0]);
            }
            const evalRes = scoreOutfitAesthetics(picked, targetStyle, day);

            // Capsule luggage optimization: reward reusing outer/shoes/bottoms, avoid repeating yesterday's top!
            let capsuleBonus = 0;
            if (o && usedOuterIds.has(o.id)) capsuleBonus += 6;
            if (sh && usedShoesIds.has(sh.id)) capsuleBonus += 7;
            if (b && usedBottomIds.has(b.id) && usedBottomIds.size >= 2) capsuleBonus += 5;
            if (t && prevTopIds[dayIdx - 1] === t.id && tops.length > 1) capsuleBonus -= 16; // 每天内搭换新不重样

            const totalRank = evalRes.score + capsuleBonus;
            if (!bestCombo || totalRank > bestCombo.totalRank) {
              bestCombo = {
                garments: picked,
                score: evalRes.score,
                harmonyRule: evalRes.harmonyRule,
                silhouetteNote: evalRes.silhouetteNote,
                totalRank,
              };
            }
          }
        }
      }
    }

    const chosen = bestCombo!;
    for (const g of chosen.garments) {
      if (g.slot === 'outer') usedOuterIds.add(g.id);
      if (g.slot === 'bottom') usedBottomIds.add(g.id);
      if (g.slot === 'shoes') usedShoesIds.add(g.id);
      if (g.slot === 'top') prevTopIds.push(g.id);
    }

    const paletteMap = new Map<string, string>();
    for (const g of chosen.garments) paletteMap.set(g.colorName, g.colorHex);

    const weatherHint =
      day.condition === 'rainy'
        ? '雨天防滑耐脏优先，内搭提亮气色'
        : day.tempMax - day.tempMin >= 9
        ? `应对 ${day.tempMin}°C–${day.tempMax}°C 大温差，室内脱外层依然完整`
        : `契合 ${day.tempMin}°C–${day.tempMax}°C 舒适体感`;

    return {
      dayLabel: day.dayLabel,
      date: day.date,
      weather: day,
      title: `${day.dayLabel} · ${STYLE_VIBE_LABELS[targetStyle].name.split(' ')[0]}搭配`,
      vibeLabel: STYLE_VIBE_LABELS[targetStyle].name,
      colorPalette: Array.from(paletteMap.entries()).map(([name, hex]) => ({ name, hex })),
      colorHarmonyScore: chosen.score,
      harmonyRule: chosen.harmonyRule,
      silhouetteNote: chosen.silhouetteNote,
      stylistComment: `${chosen.harmonyRule}，${chosen.silhouetteNote}；${weatherHint}。`,
      garments: chosen.garments,
    };
  });

  // Deduplicate into capsule luggage garments
  const uniqueMap = new Map<string, WardrobeGarment>();
  let totalSlots = 0;
  for (const o of outfits) {
    for (const g of o.garments) {
      totalSlots += 1;
      uniqueMap.set(g.id, g);
    }
  }
  const uniqueGarments = Array.from(uniqueMap.values());

  return {
    city: forecast.city,
    targetStyle,
    outfits,
    uniqueGarments,
    reuseSavedCount: Math.max(0, totalSlots - uniqueGarments.length),
    usedRealAi: false,
  };
}

export function wardrobeGarmentsToPackingItems(garments: WardrobeGarment[]): Item[] {
  return garments.map((g) => ({
    id: `ootd-${g.id}`,
    name: `${g.name}（${g.colorName}）`,
    category: g.slot === 'shoes' ? 'shoes' : 'clothing',
    dims: [...g.dims] as [number, number, number],
    massKg: g.massKg,
    rigidity: g.slot === 'shoes' ? 'semi' : 'soft',
    compressibilityK: g.compressibilityK,
    fragile: false,
    orientationLock: g.slot === 'shoes' ? 'flat_only' : 'none',
    accessPriority: g.slot === 'outer' || g.slot === 'accessory' ? 0.72 : 0.45,
    nestableVolumeL: g.slot === 'shoes' ? 1.1 : undefined,
    color: g.colorHex,
    note: `来自「天气审美穿搭」胶囊衣橱（${g.vibe}）`,
  }));
}
