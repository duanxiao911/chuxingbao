import { TransportMode } from './types';

export interface ParsedTicket {
  id: string;
  rawText: string;
  kind: 'flight' | 'hsr';
  code: string; // e.g. MU5101 / G1234 / 9C8812
  carrier: string;
  isBudgetAirline: boolean;
  origin: string;
  destination: string;
  terminalOrGate: string;
  seat: string;
  /** ISO-like timestamp string for departure */
  departureTime: string;
  /** Estimated trip duration in minutes */
  durationMin: number;
  /** Live simulation offset in minutes (0 = on time) */
  delayMin: number;
  /** Optional updated gate/platform after change event */
  updatedGate?: string;
}

export interface TimelineNode {
  key: string;
  label: string;
  timeText: string;
  offsetMin: number; // relative to adjusted departure
  status: 'done' | 'current' | 'upcoming';
  action: string;
}

export const SAMPLE_TICKETS: Array<{ label: string; text: string }> = [
  {
    label: '示例机票（东航 MU5101）',
    text: '【东方航空】您已出票：MU5101 上海虹桥T2 -> 成都天府T1，2026-12-23 17:30起飞，19:45到达，登机口B42，座位38A。请提前2小时到达机场办理值机托运。',
  },
  {
    label: '示例廉航（春秋 9C8812）',
    text: '【春秋航空】航班提醒：9C8812 上海浦东T2 -> 厦门高崎T3，2026-12-23 18:15起飞，20:05到达，登机口C18，座位14F。温馨提示：手提行李限重7kg以内。',
  },
  {
    label: '示例高铁（复兴号 G1234）',
    text: '【铁路12306】购票成功：G1234次 上海虹桥 -> 南京南，2026-12-23 16:40开，17:45到，检票口12A，05车08F号二等座。凭身份证原件进站。',
  },
];

const CARRIER_MAP: Record<string, string> = {
  MU: '中国东方航空',
  CA: '中国国际航空',
  CZ: '中国南方航空',
  HU: '海南航空',
  '9C': '春秋航空（低成本）',
  HO: '吉祥航空',
  ZH: '深圳航空',
  FM: '上海航空',
  MF: '厦门航空',
  G: '高铁（复兴号/动车组）',
  D: '动车组',
  C: '城际动车',
};

function defaultDepartureFromNow(minutesAhead = 95): string {
  const d = new Date(Date.now() + minutesAhead * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function parseTicketText(rawText: string, forceRelativeNow = false): ParsedTicket {
  const clean = rawText.trim();
  const hasFlightSignal = /航空|航班|登机口|起飞|航站楼|值机|托运/.test(clean);
  const hasTrainSignal = /12306|高铁|动车|检票口|车次|\d+车\d+[A-F]|[GDC]\d{1,4}次/i.test(clean);
  const isTrain = hasTrainSignal && !hasFlightSignal;
  const kind: ParsedTicket['kind'] = isTrain ? 'hsr' : 'flight';

  const codeMatch = isTrain
    ? clean.match(/\b([GDC]\d{1,4})\s*次?/i)
    : clean.match(/\b([A-Z0-9]{2}\d{3,4})\b/i);
  const code = codeMatch ? codeMatch[1].toUpperCase() : isTrain ? 'G1234' : 'MU5101';

  const prefix = isTrain ? code[0] : code.slice(0, 2);
  const carrier = CARRIER_MAP[prefix] || (isTrain ? '中国铁路' : '国内航班');
  const isBudgetAirline = kind === 'flight' && /^(9C|KN|UQ|AQ|GT|GJ)/.test(code);

  const routeMatch = clean.match(/([\u4e00-\u9fa5]{2,8}(?:T\d)?)\s*(?:->|→|至|-)\s*([\u4e00-\u9fa5]{2,8}(?:T\d)?)/);
  const origin = routeMatch ? routeMatch[1] : '上海虹桥T2';
  const destination = routeMatch ? routeMatch[2] : isTrain ? '南京南' : '成都天府T1';

  const gateMatch = isTrain
    ? clean.match(/检票口\s*([A-Z0-9]{1,5})/i)
    : clean.match(/登机口\s*([A-Z0-9]{1,5})/i);
  const terminalOrGate = gateMatch ? gateMatch[1].toUpperCase() : isTrain ? '12A' : 'B42';

  const seatMatch = isTrain
    ? clean.match(/(\d{1,2}车\d{1,2}[A-F]号?)/i)
    : clean.match(/座位\s*(\d{1,2}[A-F])/i);
  const seat = seatMatch ? seatMatch[1].toUpperCase() : isTrain ? '05车08F' : '38A';

  let departureTime = defaultDepartureFromNow(95);
  if (!forceRelativeNow) {
    const dtMatch = clean.match(/(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2})/);
    if (dtMatch) {
      const [hh, mm] = dtMatch[2].split(':');
      const candidate = `${dtMatch[1]}T${hh.padStart(2, '0')}:${mm}`;
      const ts = new Date(candidate).getTime();
      // Keep demo lively if sample date is already in the past
      if (!Number.isNaN(ts) && ts > Date.now() - 60 * 60 * 1000) {
        departureTime = candidate;
      }
    }
  }

  return {
    id: `tk-${Date.now().toString(36)}`,
    rawText: clean,
    kind,
    code,
    carrier,
    isBudgetAirline,
    origin,
    destination,
    terminalOrGate,
    seat,
    departureTime,
    durationMin: isTrain ? 65 : 155,
    delayMin: 0,
  };
}

export function getAdjustedDepartureMs(ticket: ParsedTicket): number {
  const base = new Date(ticket.departureTime).getTime();
  return (Number.isNaN(base) ? Date.now() + 90 * 60 * 1000 : base) + ticket.delayMin * 60 * 1000;
}

function fmtHHMM(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function buildLiveTimeline(ticket: ParsedTicket, nowMs = Date.now()): {
  nodes: TimelineNode[];
  minutesToDeparture: number;
  headline: string;
  progressPct: number;
  recommendedMode: TransportMode;
  recommendedSuitcaseId: string;
} {
  const depMs = getAdjustedDepartureMs(ticket);
  const diffMin = Math.round((depMs - nowMs) / 60000);
  const activeGate = ticket.updatedGate || ticket.terminalOrGate;

  const specs =
    ticket.kind === 'flight'
      ? [
          { key: 'arrive', label: '抵达航站楼', offsetMin: -120, action: `前往 ${ticket.origin}，核对值机岛与电子登机牌` },
          { key: 'checkin_close', label: '停止值机/托运', offsetMin: -45, action: '托运超 100ml 液体与锐器；确认充电宝已取出随身' },
          { key: 'security', label: '安检快取过检', offsetMin: -35, action: '从顶层取出电脑、充电宝、100ml 透明袋单独放筐' },
          { key: 'gate_close', label: '登机口关闭', offsetMin: -15, action: `前往登机口 ${activeGate} 候机，留意广播变更` },
          { key: 'depart', label: '航班起飞', offsetMin: 0, action: `${ticket.code} 起飞，座位 ${ticket.seat}` },
          { key: 'arrive_dest', label: '预计落地', offsetMin: ticket.durationMin, action: `抵达 ${ticket.destination}，前往转盘提取托运行李` },
        ]
      : [
          { key: 'arrive', label: '到达高铁站', offsetMin: -45, action: `抵达 ${ticket.origin}，刷身份证原件进站安检` },
          { key: 'check_screen', label: '候车大厅核对检票口', offsetMin: -25, action: `查看电子屏确认检票口 ${activeGate} 与正晚点信息` },
          { key: 'gate_open', label: '开始检票上车', offsetMin: -15, action: `从检票口 ${activeGate} 进站，按地标颜色排队` },
          { key: 'depart', label: '列车发车', offsetMin: 0, action: `${ticket.code} 发车，座位 ${ticket.seat}，大件箱放端头` },
          { key: 'arrive_dest', label: '预计到达', offsetMin: ticket.durationMin, action: `抵达 ${ticket.destination}，按出口编号换乘地铁` },
        ];

  let currentIdx = specs.findIndex((s) => nowMs < depMs + s.offsetMin * 60000);
  if (currentIdx === -1) currentIdx = specs.length - 1;

  const nodes: TimelineNode[] = specs.map((s, idx) => ({
    key: s.key,
    label: s.label,
    timeText: fmtHHMM(depMs + s.offsetMin * 60000),
    offsetMin: s.offsetMin,
    status: idx < currentIdx ? 'done' : idx === currentIdx ? 'current' : 'upcoming',
    action: s.action,
  }));

  const startMs = depMs + specs[0].offsetMin * 60000;
  const endMs = depMs + specs[specs.length - 1].offsetMin * 60000;
  const progressPct = Math.max(0, Math.min(100, Math.round(((nowMs - startMs) / Math.max(1, endMs - startMs)) * 100)));

  const headline =
    diffMin > 0
      ? `距离${ticket.kind === 'flight' ? '起飞' : '发车'}还有 ${diffMin} 分钟${ticket.delayMin > 0 ? `（已按延误 +${ticket.delayMin} 分钟重算）` : ''}`
      : diffMin > -ticket.durationMin
      ? `行程进行中（已${ticket.kind === 'flight' ? '起飞' : '发车'} ${Math.abs(diffMin)} 分钟）`
      : '本段行程已完成，记得检查酒店/行李不遗漏';

  const recommendedMode: TransportMode =
    ticket.kind === 'hsr' ? 'hsr' : ticket.isBudgetAirline ? 'flight_budget' : 'flight_standard';
  const recommendedSuitcaseId = ticket.isBudgetAirline ? 'carryon-20-budget' : 'carryon-20-std';

  return { nodes, minutesToDeparture: diffMin, headline, progressPct, recommendedMode, recommendedSuitcaseId };
}
