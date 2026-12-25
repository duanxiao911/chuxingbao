import { CtripSopInput, Item, TripPlan } from './types';
import { CATEGORY_COLORS } from './presets';
import { generateTripPlanFromSop, parsePromptToSop } from './planner';
import { ColorFamily, FitSilhouette, GarmentSlot, StyleVibe, WardrobeGarment } from './wardrobe';
import { CityWeatherForecast } from './weather';

export interface AiConfig {
  provider: 'zhipu' | 'qwen' | 'doubao' | 'deepseek' | 'custom';
  baseUrl: string;
  apiKey: string;
  chatModel: string;
  visionModel: string;
}

export const AI_PROVIDER_PRESETS: Record<
  AiConfig['provider'],
  { label: string; baseUrl: string; chatModel: string; visionModel: string; tip: string }
> = {
  zhipu: {
    label: '智谱开放平台（GLM，含免费视觉模型）',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    chatModel: 'glm-4-flash',
    visionModel: 'glm-4v-flash',
    tip: 'glm-4-flash 与 glm-4v-flash 均有免费额度，非常适合比赛演示',
  },
  qwen: {
    label: '阿里云百炼（通义千问 Qwen）',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    chatModel: 'qwen-plus',
    visionModel: 'qwen-vl-max',
    tip: '中文理解与票根/瓶身 OCR 识别极强',
  },
  doubao: {
    label: '火山方舟（豆包 Doubao）',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    chatModel: 'doubao-1-5-pro-32k-250115',
    visionModel: 'doubao-1-5-vision-pro-32k-250115',
    tip: '请填写你的推理接入点 Endpoint ID 或模型名',
  },
  deepseek: {
    label: 'DeepSeek（文本规划）',
    baseUrl: 'https://api.deepseek.com/v1',
    chatModel: 'deepseek-chat',
    visionModel: 'deepseek-chat',
    tip: '擅长结构化行程规划（视觉拍照建议搭配智谱/千问）',
  },
  custom: {
    label: '自定义 OpenAI 兼容接口',
    baseUrl: 'https://api.openai.com/v1',
    chatModel: 'gpt-4o-mini',
    visionModel: 'gpt-4o-mini',
    tip: '支持任意 OpenAI Chat Completions 协议代理',
  },
};

const AI_CFG_KEY = 'chuxingbao_ai_config_v2';

export function loadAiConfig(): AiConfig {
  try {
    const raw = localStorage.getItem(AI_CFG_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  const preset = AI_PROVIDER_PRESETS.zhipu;
  return {
    provider: 'zhipu',
    baseUrl: preset.baseUrl,
    apiKey: '',
    chatModel: preset.chatModel,
    visionModel: preset.visionModel,
  };
}

export function saveAiConfig(cfg: AiConfig): void {
  try {
    localStorage.setItem(AI_CFG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function isAiReady(cfg: AiConfig): boolean {
  return Boolean(cfg.apiKey.trim() && cfg.baseUrl.trim() && cfg.chatModel.trim());
}

function extractJsonBlock(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return text.slice(firstBrace, lastBrace + 1);
  }
  return text.trim();
}

async function callChatCompletion(
  cfg: AiConfig,
  model: string,
  messages: unknown[],
  temperature = 0.35
): Promise<string> {
  const url = `${cfg.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
    }),
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`API 请求失败 (${resp.status})：${errText.slice(0, 160)}`);
  }
  const data = await resp.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new Error('模型返回内容为空');
  return content;
}

export async function testAiConnection(cfg: AiConfig): Promise<string> {
  const reply = await callChatCompletion(
    cfg,
    cfg.chatModel,
    [{ role: 'user', content: '请只回复“连接成功”四个字。' }],
    0
  );
  return reply.trim().slice(0, 40);
}

const CTRIP_SOP_SYSTEM_PROMPT = `你是一位持有「携程旅行定制师（中级）」认证且具备民航运输服务专业背景的资深 AI 行程定制师。
严格遵循携程中级定制师 10 步首呼 SOP 规则：
1. 标题规范：For [人数/人群] · [出发地] → [目的地] [X天Y晚] [主题定制]
2. 大交通 + 小交通衔接清晰；10岁以内儿童必须注明儿童安全座椅；银发/行动不便人群必须慢节奏、平地优先、标注医疗设备（如呼吸机/制氧机/常备药）民航报备提醒。
3. 时间轴连贯、空间顺路不折返，舱位/座位/房型与预算匹配。
4. 同时输出该行程对应的物理级行李清单（含长宽高cm、重量kg、软硬rigidity、液体ml、锂电池Wh、易碎fragile），用于直接送入 3D 装箱引擎。

你必须**只输出一个合法 JSON**，严格符合如下结构（不要输出多余解释）：
{
  "title": "字符串",
  "summary": "一句总结",
  "recommendedSuitcaseId": "carryon-20-std | carryon-20-budget | checked-24 | checked-28 | backpack-28l",
  "recommendedTransportMode": "flight_standard | flight_budget | hsr | metro",
  "sopChecks": [{"label": "规则项", "value": "核验结论", "passed": true}],
  "days": [
    {
      "day": 1,
      "title": "当日主题",
      "transportNote": "大交通与小交通衔接说明",
      "hotel": "酒店档次与房型建议",
      "slots": [{"time": "09:00-11:30", "activity": "活动", "tip": "避坑/专业提示"}]
    }
  ],
  "budgetBreakdown": [{"category": "大交通", "amount": 1200, "note": "说明"}],
  "totalBudgetPerPerson": 3500,
  "suggestedItems": [
    {
      "name": "物品名",
      "category": "clothing|shoes|electronics|toiletry|liquid|battery|document|tool|fragile|other",
      "dims": [25, 18, 10],
      "massKg": 0.6,
      "rigidity": "rigid|semi|soft",
      "compressibilityK": 1.0,
      "fragile": false,
      "orientationLock": "none|this_side_up|flat_only",
      "accessPriority": 0.6,
      "liquidMl": 0,
      "batteryWh": 0
    }
  ]
}`;

export async function aiGenerateTripPlan(
  prompt: string,
  fallbackSop: CtripSopInput,
  cfg: AiConfig
): Promise<{ plan: TripPlan; usedRealAi: boolean; modelUsed?: string }> {
  if (!isAiReady(cfg)) {
    const parsed = parsePromptToSop(prompt, fallbackSop);
    return { plan: generateTripPlanFromSop(parsed), usedRealAi: false };
  }

  const raw = await callChatCompletion(cfg, cfg.chatModel, [
    { role: 'system', content: CTRIP_SOP_SYSTEM_PROMPT },
    { role: 'user', content: `用户出行需求：${prompt}` },
  ]);

  const json = JSON.parse(extractJsonBlock(raw));
  const items: Item[] = (Array.isArray(json.suggestedItems) ? json.suggestedItems : []).map(
    (it: Record<string, unknown>, idx: number) => {
      const cat = (it.category as Item['category']) || 'other';
      const dimsArr = Array.isArray(it.dims) && it.dims.length === 3 ? it.dims.map(Number) : [20, 14, 8];
      return {
        id: `ai-${Date.now().toString(36)}-${idx}`,
        name: String(it.name || `出行物品 ${idx + 1}`),
        category: cat,
        dims: [
          Math.max(2, dimsArr[0] || 18),
          Math.max(2, dimsArr[1] || 12),
          Math.max(1, dimsArr[2] || 6),
        ],
        massKg: Math.max(0.05, Number(it.massKg) || 0.35),
        rigidity: (it.rigidity as Item['rigidity']) || 'semi',
        compressibilityK: Math.max(1, Number(it.compressibilityK) || 1),
        fragile: Boolean(it.fragile),
        orientationLock: (it.orientationLock as Item['orientationLock']) || 'none',
        accessPriority: Math.max(0, Math.min(1, Number(it.accessPriority) || 0.5)),
        liquidMl: Number(it.liquidMl) > 0 ? Number(it.liquidMl) : undefined,
        batteryWh: Number(it.batteryWh) > 0 ? Number(it.batteryWh) : undefined,
        color: CATEGORY_COLORS[cat] || '#2563eb',
      };
    }
  );

  const plan: TripPlan = {
    title: String(json.title || 'AI 定制出行方案'),
    subtitle: `由真实大模型（${cfg.chatModel}）结合携程中级定制师 SOP 实时生成`,
    badge: `真 AI Agent · ${cfg.chatModel}`,
    summary: String(json.summary || ''),
    sopChecks: Array.isArray(json.sopChecks) ? json.sopChecks : [],
    days: Array.isArray(json.days) ? json.days : [],
    budgetBreakdown: Array.isArray(json.budgetBreakdown) ? json.budgetBreakdown : [],
    totalBudgetPerPerson: Number(json.totalBudgetPerPerson) || fallbackSop.budgetPerPerson,
    recommendedSuitcaseId: String(json.recommendedSuitcaseId || 'carryon-20-std'),
    recommendedTransportMode: (json.recommendedTransportMode as TripPlan['recommendedTransportMode']) || 'flight_standard',
    suggestedItems: items.length > 0 ? items : generateTripPlanFromSop(parsePromptToSop(prompt, fallbackSop)).suggestedItems,
  };

  return { plan, usedRealAi: true, modelUsed: cfg.chatModel };
}

export interface VisionItemAnalysis {
  name: string;
  category: Item['category'];
  dims: [number, number, number];
  massKg: number;
  rigidity: Item['rigidity'];
  fragile: boolean;
  orientationLock: Item['orientationLock'];
  liquidMl?: number;
  batteryWh?: number;
  isAerosol?: boolean;
  isSharp?: boolean;
  flightVerdict: string;
  hsrVerdict: string;
  metroVerdict: string;
  advice: string;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.readAsDataURL(file);
  });
}

export async function aiAnalyzeItemImage(dataUrl: string, cfg: AiConfig): Promise<VisionItemAnalysis> {
  if (!isAiReady(cfg)) {
    throw new Error('请先点击右上角「AI 模型设置」填入你的 API Key，即可启用真实拍照视觉识别');
  }
  const prompt = `你是民航安检与 3D 装箱视觉识别专家。请识别图片中的物品（可能是护肤品/液体瓶/充电宝/数码/日用品/疑似违禁品），估算其外包络尺寸(cm)和重量(kg)，并按中国民航局与国铁12306规定给出携带建议。
只输出严格合法的 JSON：
{
  "name": "物品名称与规格(如 150ml防晒喷雾)",
  "category": "clothing|shoes|electronics|toiletry|liquid|battery|document|tool|fragile|other",
  "dims": [16, 6, 5],
  "massKg": 0.2,
  "rigidity": "rigid|semi|soft",
  "fragile": false,
  "orientationLock": "none|this_side_up|flat_only",
  "liquidMl": 0,
  "batteryWh": 0,
  "isAerosol": false,
  "isSharp": false,
  "flightVerdict": "飞机携带结论（限30字内）",
  "hsrVerdict": "高铁携带结论（限30字内）",
  "metroVerdict": "地铁携带结论（限30字内）",
  "advice": "一句话实操建议"
}`;

  const raw = await callChatCompletion(cfg, cfg.visionModel || cfg.chatModel, [
    {
      role: 'user',
      content: [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: dataUrl } },
      ],
    },
  ]);

  const j = JSON.parse(extractJsonBlock(raw));
  const dims = Array.isArray(j.dims) && j.dims.length === 3 ? j.dims.map(Number) : [16, 8, 6];
  return {
    name: String(j.name || '识别物品'),
    category: (j.category as Item['category']) || 'other',
    dims: [Math.max(2, dims[0] || 16), Math.max(2, dims[1] || 8), Math.max(1, dims[2] || 6)],
    massKg: Math.max(0.05, Number(j.massKg) || 0.25),
    rigidity: (j.rigidity as Item['rigidity']) || 'semi',
    fragile: Boolean(j.fragile),
    orientationLock: (j.orientationLock as Item['orientationLock']) || 'none',
    liquidMl: Number(j.liquidMl) > 0 ? Number(j.liquidMl) : undefined,
    batteryWh: Number(j.batteryWh) > 0 ? Number(j.batteryWh) : undefined,
    isAerosol: Boolean(j.isAerosol),
    isSharp: Boolean(j.isSharp),
    flightVerdict: String(j.flightVerdict || '请核对包装标注'),
    hsrVerdict: String(j.hsrVerdict || '请核对铁路目录'),
    metroVerdict: String(j.metroVerdict || '正常过检'),
    advice: String(j.advice || '建议按物理属性合理装箱'),
  };
}

export async function aiExtractTicketFromImage(dataUrl: string, cfg: AiConfig): Promise<string> {
  if (!isAiReady(cfg)) {
    throw new Error('请先点击右上角「AI 模型设置」填入你的 API Key，即可启用拍照识别票根');
  }
  const prompt = `请识别这张机票/登机牌/高铁票/行程单截图中的行程信息，严禁输出身份证号！
请直接整理成一行中文通知文本，格式如下：
航班或车次 出发站->到达站 YYYY-MM-DD HH:MM起飞(或开)，登机口(或检票口)XX，座位XX。`;

  return callChatCompletion(cfg, cfg.visionModel || cfg.chatModel, [
    {
      role: 'user',
      content: [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: dataUrl } },
      ],
    },
  ]);
}

/** 拍照识别用户衣柜中的衣物（支持单件或一张衣柜照片识别多件），提取色彩美学、廓形与折叠尺寸 */
export async function aiAnalyzeWardrobePhoto(dataUrl: string, cfg: AiConfig): Promise<WardrobeGarment[]> {
  if (!isAiReady(cfg)) {
    throw new Error('请先点击右上角「配置真 AI 模型」填入你的 API Key，即可拍照识别衣柜里的衣服');
  }
  const prompt = `你是资深服装买手兼 3D 行李装箱专家。请仔细观察用户拍下的衣物/衣柜照片，识别其中清晰可见的 1–4 件衣物或鞋履。
严格按如下 JSON 数组返回（只输出合法 JSON，不要额外解释）：
{
  "garments": [
    {
      "name": "精准单品名(如 燕麦色羊绒开衫 / 炭灰阔腿西裤)",
      "slot": "outer|top|bottom|shoes|accessory",
      "colorName": "中文审美色名(如 燕麦浅杏/深藏青/美拉德深咖)",
      "colorHex": "#b68d65",
      "colorFamily": "neutral_light|neutral_dark|earth|blue_denim|accent_warm|accent_cool",
      "silhouette": "slim|regular|oversized",
      "vibe": "clean_fit|old_money|smart_casual|outdoor_urban|resort_relaxed",
      "tempRange": [4, 18],
      "warmth": 3,
      "waterResistant": false,
      "dims": [28, 20, 6],
      "massKg": 0.45,
      "compressibilityK": 1.8
    }
  ]
}`;

  const raw = await callChatCompletion(cfg, cfg.visionModel || cfg.chatModel, [
    {
      role: 'user',
      content: [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: dataUrl } },
      ],
    },
  ]);

  const parsed = JSON.parse(extractJsonBlock(raw));
  const list = Array.isArray(parsed.garments) ? parsed.garments : [parsed];

  return list.slice(0, 5).map((g: Record<string, unknown>, idx: number) => {
    const dims = Array.isArray(g.dims) && g.dims.length === 3 ? g.dims.map(Number) : [28, 20, 6];
    const tr = Array.isArray(g.tempRange) && g.tempRange.length === 2 ? g.tempRange.map(Number) : [8, 20];
    return {
      id: `uw-${Date.now().toString(36)}-${idx}`,
      name: String(g.name || `衣柜单品 ${idx + 1}`),
      slot: (g.slot as GarmentSlot) || 'top',
      colorName: String(g.colorName || '中性色'),
      colorHex: typeof g.colorHex === 'string' && g.colorHex.startsWith('#') ? g.colorHex : '#64748b',
      colorFamily: (g.colorFamily as ColorFamily) || 'neutral_light',
      silhouette: (g.silhouette as FitSilhouette) || 'regular',
      vibe: (g.vibe as StyleVibe) || 'clean_fit',
      tempRange: [Number(tr[0]) || 6, Number(tr[1]) || 20],
      warmth: Math.max(1, Math.min(5, Number(g.warmth) || 2)),
      waterResistant: Boolean(g.waterResistant),
      dims: [Math.max(8, dims[0] || 26), Math.max(8, dims[1] || 18), Math.max(2, dims[2] || 6)],
      massKg: Math.max(0.1, Number(g.massKg) || 0.35),
      compressibilityK: Math.max(1, Math.min(2.6, Number(g.compressibilityK) || 1.7)),
      imageUrl: list.length === 1 ? dataUrl : undefined,
      isUserUploaded: true,
    };
  });
}

/** 可选：用真 AI 时尚造型师对基于用户真实衣柜的搭配给出深度审美点评与细节点睛建议 */
export async function aiRefineOutfitCommentary(
  forecast: CityWeatherForecast,
  styleName: string,
  outfitSummaries: string[],
  cfg: AiConfig
): Promise<string> {
  if (!isAiReady(cfg)) return '';
  const prompt = `你是高级私人穿搭造型师（强调松弛感、三色原则与比例协调，拒绝土味混搭）。
目的地：${forecast.city}（${forecast.summary}）
用户期望风格：${styleName}
以下是由用户真实衣柜单品组合出的每日方案：
${outfitSummaries.join('\n')}

请用 3 句精炼、有审美洞察的话（总字数 ≤130 字）点评这套胶囊衣橱的配色呼应、温差叠穿技巧以及一个拍照出片细节（如挽袖、丝巾/围巾系法或鞋袜呼应）。`;

  return (await callChatCompletion(cfg, cfg.chatModel, [{ role: 'user', content: prompt }], 0.6)).trim();
}
