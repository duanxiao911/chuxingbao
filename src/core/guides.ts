export interface GuideStep {
  step: number;
  timeTag: string;
  title: string;
  detail: string;
  pitfall: string;
}

export interface TransportGuide {
  id: 'flight' | 'hsr' | 'metro';
  name: string;
  tagline: string;
  arriveAdvice: string;
  steps: GuideStep[];
}

export const TRANSPORT_GUIDES: TransportGuide[] = [
  {
    id: 'flight',
    name: '第一次坐飞机（国内）',
    tagline: '值机 → 托运 → 安检 → 登机全流程',
    arriveAdvice: '建议提前 120 分钟抵达机场（大型枢纽如虹桥/浦东/天府/大兴尤为重要）',
    steps: [
      {
        step: 1,
        timeTag: 'T-120 分钟',
        title: '查航站楼与柜台值机',
        detail: '先看购票 App 确认是 T1 还是 T2 航站楼；无托运行李可提前在手机选座取电子登机牌，有托运需去航司柜台或自助托运机。',
        pitfall: '避坑：国内航班一般起飞前 40–45 分钟停止办理值机和托运，卡点必误机。',
      },
      {
        step: 2,
        timeTag: 'T-90 分钟',
        title: '行李称重与托运核对',
        detail: '20 寸超标液体（>100ml）、锐器必须放托运箱；托运完成后等 3–5 分钟，屏幕确认行李通过安检再离开。',
        pitfall: '避坑：充电宝、备用锂电池、打火机严禁托运！务必提前取出来放到随身包。',
      },
      {
        step: 3,
        timeTag: 'T-65 分钟',
        title: '刷身份证过安检',
        detail: '提前把电脑、平板、充电宝、透明液体袋、雨伞单独拿出放进安检筐；外套和金属腰带视提示取下。',
        pitfall: '避坑：液体看的是“瓶身标注容量”而不是剩多少；120ml 洗面奶只剩半瓶也不能带上飞机。',
      },
      {
        step: 4,
        timeTag: 'T-35 分钟',
        title: '核对登机口与开始登机',
        detail: '看机场大屏核对最终登机口（偶尔会临时变更），起飞前 15–20 分钟一般关闭登机口。',
        pitfall: '避坑：买完东西/上完洗手间后一定再抬头看一眼屏幕，别在原地干等。',
      },
      {
        step: 5,
        timeTag: '落地后',
        title: '提取托运行李',
        detail: '跟着“行李提取 / Baggage Claim”指示牌走，对照屏幕航班号找对应转盘，核对行李牌尾号防止拿错。',
        pitfall: '避坑：很多 20/24 寸黑色拉杆箱长得一样，出发前绑个彩色行李带或贴纸一眼认出。',
      },
    ],
  },
  {
    id: 'hsr',
    name: '第一次坐高铁 / 动车',
    tagline: '进站 → 候车 → 检票 → 上车找座',
    arriveAdvice: '建议提前 40–50 分钟到站（节假日春运提前 60–90 分钟）',
    steps: [
      {
        step: 1,
        timeTag: 'T-45 分钟',
        title: '刷身份证进站与安检',
        detail: '无需取纸质车票！走实名制通道刷身份证原件进站，随身包过安检仪，液体水杯一般需当场喝一口或过液检仪。',
        pitfall: '避坑：刀刃超 60mm 的水果刀、修眉剪、自热火锅发热包、易燃喷雾禁止进站。',
      },
      {
        step: 2,
        timeTag: 'T-30 分钟',
        title: '看大屏找检票口',
        detail: '在 12306 App 或候车大厅电子屏查对应车次（如 G1234）的检票口与“正晚点”状态。',
        pitfall: '避坑：同一车站可能有多个同名车厢方向，注意看“东/西”“A/B”侧检票口。',
      },
      {
        step: 3,
        timeTag: 'T-15 分钟',
        title: '看地标颜色排队检票',
        detail: '进站台后先看地上“蓝/绿/黄/紫”地标颜色与屏幕对应车厢号，站在正确颜色前等车门。',
        pitfall: '避坑：高铁停站通常只有 2–5 分钟，先下后上，大件箱子提前准备推上车。',
      },
      {
        step: 4,
        timeTag: '上车后',
        title: '座位字母速记口诀',
        detail: '二等座：A/F 靠窗，C/D 靠过道，B 在中间；一等座：A/F 靠窗，C/D 靠过道。大件箱放车厢端头行李架。',
        pitfall: '避坑：28 寸大箱很难举上头顶行李架，早点上车占住车厢连接处的大件行李位。',
      },
    ],
  },
  {
    id: 'metro',
    name: '第一次坐城市地铁',
    tagline: '扫码 → 安检 → 看方向 → 换乘',
    arriveAdvice: '用支付宝/微信搜「城市+乘车码」免购票排队，避开早晚高峰带大箱',
    steps: [
      {
        step: 1,
        timeTag: '进站前',
        title: '开通乘车码 / NFC',
        detail: '提前在支付宝/微信搜索目的地“地铁乘车码”并绑定免密支付，或使用手机钱包交通卡直接刷卡进闸。',
        pitfall: '避坑：部分城市公交码和地铁码是分开的，进闸前确认显示的是“地铁”。',
      },
      {
        step: 2,
        timeTag: '安检口',
        title: '大箱子注意走无障碍电梯',
        detail: '拉杆箱过安检机即可；超过 24 寸的大箱务必找“垂梯 / 无障碍电梯”上下楼，既安全又不挡人。',
        pitfall: '避坑：带大箱子千万别硬挤扶梯，轮子卡槽或箱体滑落非常危险。',
      },
      {
        step: 3,
        timeTag: '站台层',
        title: '先看“开往终点站”再上车',
        detail: '确认线路编号（如 2 号线）以及列车“开往 XX 方向”是否包含你要去的那一站，再候车。',
        pitfall: '避坑：部分地铁有“区间车/快慢车”，上车前扫一眼站台电子屏确认是否停靠目的地。',
      },
      {
        step: 4,
        timeTag: '出站时',
        title: '看出口编号少走冤枉路',
        detail: '高德/百度地图会直接写明“从 B2 口出”，按站内黄色指示牌走，出站比盲目走远少走 10 分钟。',
        pitfall: '避坑：机场/高铁站接驳地铁记得预留 10–15 分钟步行换乘缓冲。',
      },
    ],
  },
];
