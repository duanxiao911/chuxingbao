/**
 * 出行宝 ChuxingBao — 统一数据契约（独立原创）
 * 单位约定：长度一律使用 cm，重量一律使用 kg，容积使用 L，液体使用 ml，锂电池能量使用 Wh。
 * 坐标系（平放装箱视角，右手系）：
 *   X: 箱体纵向长度 [0, L]，X = L 为滚轮端（立起拖行时的底部，重物应靠向 X = L）
 *   Y: 箱体横向宽度 [0, W]
 *   Z: 箱体开口深度 [0, H]，Z = 0 为壳底，Z = H 为箱盖开口面（快取物品靠顶层）
 */

export type TransportMode = 'flight_standard' | 'flight_budget' | 'hsr' | 'metro';
export type CompartmentMode = 'single' | 'dual';
export type Rigidity = 'rigid' | 'semi' | 'soft';
export type OrientationLock = 'none' | 'this_side_up' | 'flat_only';
export type ComplianceVerdict =
  | 'carry_on_ok'
  | 'carry_on_only'
  | 'checked_only'
  | 'restricted'
  | 'prohibited';

export interface Item {
  id: string;
  name: string;
  category: 'clothing' | 'shoes' | 'electronics' | 'toiletry' | 'liquid' | 'battery' | 'document' | 'tool' | 'fragile' | 'other';
  /** 未压缩/原始外包络尺寸 [L, W, H] cm */
  dims: [number, number, number];
  massKg: number;
  rigidity: Rigidity;
  /** 软质物品压缩系数 k >= 1.0（松散体积 / 压缩后体积），仅 soft/semi 生效 */
  compressibilityK: number;
  fragile: boolean;
  orientationLock: OrientationLock;
  /** 0..1 取用优先级，越高越优先置于顶层/快取层 */
  accessPriority: number;
  /** 可作为内腔宿主（如运动鞋、收纳盒），单位 L */
  nestableVolumeL?: number;
  /** 允许被塞入鞋腔/宿主的小件（如袜子、内衣、数据线） */
  canBeNested?: boolean;
  /** 液体标称容器容量（ml），按容器标注而非剩余量判定 */
  liquidMl?: number;
  /** 是否气雾/压力喷雾罐 */
  isAerosol?: boolean;
  /** 锂电池额定能量（Wh） */
  batteryWh?: number;
  /** 是否锐器/刀具 */
  isSharp?: boolean;
  /** 可选条码 */
  barcode?: string;
  /** 数量 */
  qty?: number;
  /** 颜色（用于可视化区分） */
  color?: string;
  note?: string;
}

export interface Suitcase {
  id: string;
  name: string;
  subtitle: string;
  /** 内部可用净尺寸 [L, W, H] cm */
  dims: [number, number, number];
  /** 外廓尺寸 [L, W, H] cm，用于航司登机尺寸判定 */
  outerDims: [number, number, number];
  maxWeightKg: number;
  compartmentMode: CompartmentMode;
  /** 拉杆槽/轮井占位扣减提示（百分比） */
  railLossPct: number;
  /** 适合场景 */
  scene: string;
  /** 尺寸安全膨胀系数（如 0.04 = +4%） */
  tolerancePct: number;
}

export interface ComplianceCheck {
  itemId: string;
  itemName: string;
  verdict: ComplianceVerdict;
  title: string;
  reason: string;
  action: string;
  basis: string;
}

export interface Placement {
  step: number;
  itemId: string;
  name: string;
  category: Item['category'];
  /** 最小角坐标 [x, y, z] cm */
  position: [number, number, number];
  /** 放置后沿 X/Y/Z 实际占用尺寸 [dx, dy, dz] cm（已含冗余与压缩） */
  size: [number, number, number];
  /** 原始尺寸 */
  rawDims: [number, number, number];
  massKg: number;
  rigidity: Rigidity;
  fragile: boolean;
  orientationLock: OrientationLock;
  accessPriority: number;
  color: string;
  layer: 'bottom' | 'middle' | 'top';
  zone: 'main' | 'left' | 'right';
  nestedIn?: string;
  compressedFrom?: number;
}

export interface UnpackedItem {
  itemId: string;
  name: string;
  reason: string;
  suggestion: string;
  dims: [number, number, number];
  massKg: number;
}

export interface ValidationIssue {
  severity: 'error' | 'warn';
  code:
    | 'COLLISION'
    | 'OUT_OF_BOUNDS'
    | 'LOW_SUPPORT'
    | 'FRAGILE_CRUSHED'
    | 'ORIENTATION_VIOLATION'
    | 'OVERWEIGHT';
  itemId: string;
  message: string;
}

export interface ValidationReport {
  valid: boolean;
  errorCount: number;
  warnCount: number;
  issues: ValidationIssue[];
  /** 底面平均支撑率 0..1 */
  avgSupportRatio: number;
  /** 质心 X 相对箱体中点向滚轮端的偏移率（正值=偏向滚轮端，更稳） */
  comWheelBiasPct: number;
  /** 质心三维坐标 cm */
  com: [number, number, number];
  score: number;
}

export interface PackPlan {
  strategy: string;
  suitcase: Suitcase;
  placements: Placement[];
  unpacked: UnpackedItem[];
  nestedPairs: Array<{ childName: string; hostName: string }>;
  totalMassKg: number;
  packedVolumeL: number;
  containerVolumeL: number;
  utilizationPct: number;
  validation: ValidationReport;
  solveTimeMs: number;
  candidatesEvaluated: number;
  complianceAlerts: ComplianceCheck[];
}

export interface CtripSopInput {
  promptText: string;
  origin: string;
  destination: string;
  days: number;
  nights: number;
  travelers: number;
  groupType: 'student' | 'business' | 'couple' | 'family_kids' | 'senior';
  hasChildUnder10: boolean;
  firstTime: boolean;
  transport: 'flight' | 'hsr';
  seatClass: string;
  budgetPerPerson: number;
  hotelTier: string;
  roomType: string;
}

export interface ItineraryDay {
  day: number;
  title: string;
  transportNote: string;
  slots: Array<{ time: string; activity: string; tip: string }>;
  hotel: string;
}

export interface TripPlan {
  title: string;
  subtitle: string;
  badge: string;
  summary: string;
  sopChecks: Array<{ label: string; value: string; passed: boolean }>;
  days: ItineraryDay[];
  budgetBreakdown: Array<{ category: string; amount: number; note: string }>;
  totalBudgetPerPerson: number;
  recommendedSuitcaseId: string;
  recommendedTransportMode: TransportMode;
  suggestedItems: Item[];
}

export interface BarcodeProduct {
  barcode: string;
  name: string;
  brand?: string;
  category: Item['category'];
  dims: [number, number, number];
  massKg: number;
  rigidity: Rigidity;
  fragile?: boolean;
  orientationLock?: OrientationLock;
  liquidMl?: number;
  isAerosol?: boolean;
  batteryWh?: number;
  isSharp?: boolean;
  note?: string;
  isUserSaved?: boolean;
}
