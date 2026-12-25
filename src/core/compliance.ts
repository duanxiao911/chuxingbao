import { ComplianceCheck, ComplianceVerdict, Item, Suitcase, TransportMode } from './types';

const VERDICT_ORDER: Record<ComplianceVerdict, number> = {
  prohibited: 0,
  restricted: 1,
  checked_only: 2,
  carry_on_only: 3,
  carry_on_ok: 4,
};

export function checkItemCompliance(item: Item, mode: TransportMode): ComplianceCheck {
  const isFlight = mode === 'flight_standard' || mode === 'flight_budget';
  const name = item.name;

  // 1. 锂电池 / 充电宝规则
  if (item.category === 'battery' || (item.batteryWh && item.batteryWh > 0) || /充电宝|移动电源|锂电|户外电源/.test(name)) {
    const wh = item.batteryWh ?? (/户外/.test(name) ? 180 : 37);
    if (isFlight) {
      if (wh > 160) {
        return {
          itemId: item.id,
          itemName: name,
          verdict: 'prohibited',
          title: '严禁登机与托运',
          reason: `额定能量约 ${wh}Wh，超过民航 160Wh 红线`,
          action: '请勿携带，改用 ≤100Wh 充电宝',
          basis: '中国民航局《旅客携带锂电池规定》',
        };
      }
      if (wh > 100) {
        return {
          itemId: item.id,
          itemName: name,
          verdict: 'restricted',
          title: '需航司批准·仅限随身',
          reason: `额定能量 ${wh}Wh（100–160Wh 区间），限带 2 块且严禁托运`,
          action: '提前向航司申报，放入随身包顶层',
          basis: '中国民航局《旅客携带锂电池规定》',
        };
      }
      return {
        itemId: item.id,
        itemName: name,
        verdict: 'carry_on_only',
        title: '仅限随身（严禁托运）',
        reason: `额定能量 ${wh}Wh ≤100Wh，标识清晰可随身登机`,
        action: '放于随身箱/背包顶层快取区，切勿放入托运箱',
        basis: '中国民航局《旅客携带锂电池规定》',
      };
    }
    if (mode === 'hsr') {
      return {
        itemId: item.id,
        itemName: name,
        verdict: wh > 100 ? 'prohibited' : 'carry_on_ok',
        title: wh > 100 ? '超过铁路 100Wh 限值' : '可随身携带乘车',
        reason: wh > 100 ? `单块额定能量 ${wh}Wh 超过铁路旅客携带上限（100Wh）` : `标志清晰、单块 ≤100Wh 符合铁路规定`,
        action: wh > 100 ? '请勿携带上车' : '正常随身携带，勿在车厢无人看管充电',
        basis: '国铁集团 12306《铁路旅客禁止、限制携带和托运物品目录》',
      };
    }
  }

  // 2. 压力喷雾罐规则
  if (item.isAerosol || /喷雾|发胶|定型|摩丝|杀虫/.test(name)) {
    const ml = item.liquidMl ?? 150;
    if (isFlight) {
      return {
        itemId: item.id,
        itemName: name,
        verdict: 'checked_only',
        title: '建议托运（禁随身）',
        reason: `压力喷雾罐（${ml}ml），若含易燃推进剂或超 100ml 均不可随身`,
        action: '移入托运箱并用衣物包裹；若无托运额请改用非气雾分装',
        basis: '中国民航局液态与自喷压力容器携带规定',
      };
    }
    if (mode === 'hsr') {
      const ok = ml <= 150;
      return {
        itemId: item.id,
        itemName: name,
        verdict: ok ? 'restricted' : 'prohibited',
        title: ok ? '限带 1 瓶（≤150ml）' : '超过高铁 150ml 限额',
        reason: `铁路规定自喷压力容器单体 ≤150ml，累计 ≤600ml`,
        action: ok ? '请核对总喷雾瓶数量，切勿在车厢内喷洒' : '请更换 ≤150ml 包装或提前寄递',
        basis: '国铁集团 12306 限带物品目录',
      };
    }
    return {
      itemId: item.id,
      itemName: name,
      verdict: 'restricted',
      title: '地铁注意易燃标识',
      reason: '含易燃标识（火焰图标）的压力罐严禁进地铁',
      action: '检查瓶身是否有易燃警告图标',
      basis: '城市轨道交通安检通则',
    };
  }

  // 3. 液体规则
  if (item.category === 'liquid' || (item.liquidMl && item.liquidMl > 0) || /洁面|洗面奶|爽肤水|精华|乳液|护理液|香水|洗发/.test(name)) {
    const ml = item.liquidMl ?? 100;
    if (isFlight && ml > 100) {
      return {
        itemId: item.id,
        itemName: name,
        verdict: 'checked_only',
        title: '仅限托运（超 100ml）',
        reason: `容器标称 ${ml}ml，民航按瓶身容积而非余量判定`,
        action: '改用 ≤100ml 分装瓶，或转入 24/28 寸托运箱',
        basis: '中国民航局《随身携带液态物品公告》',
      };
    }
    if (isFlight) {
      return {
        itemId: item.id,
        itemName: name,
        verdict: 'carry_on_ok',
        title: '可随身（需透明袋）',
        reason: `单瓶 ${ml}ml ≤100ml，需汇总装入 ≤1L 可重封透明袋`,
        action: '置于顶层方便安检单独取出',
        basis: '中国民航局《随身携带液态物品公告》',
      };
    }
  }

  // 4. 锐器与工具
  if (item.isSharp || item.category === 'tool' || /剪刀|修眉刀|水果刀|瑞士军刀|美工刀|剃须刀片/.test(name)) {
    if (isFlight) {
      return {
        itemId: item.id,
        itemName: name,
        verdict: 'checked_only',
        title: '仅限托运（锐器）',
        reason: '刀具/修眉刀/剪刀等锐器禁止随身携带进入客舱',
        action: '移入托运箱，勿放入随身登机箱',
        basis: '民航安全检查规则',
      };
    }
    return {
      itemId: item.id,
      itemName: name,
      verdict: 'prohibited',
      title: '严禁携带进站',
      reason: '刀刃长度超过 60mm 的利器/剪刀禁止带入高铁与地铁',
      action: '请勿随身携带，建议提前快递寄送',
      basis: '铁路/轨道交通禁止携带物品目录',
    };
  }

  // 5. 电脑与贵重易碎
  if (/笔记本|电脑|微单|相机|镜头/.test(name) && isFlight) {
    return {
      itemId: item.id,
      itemName: name,
      verdict: 'carry_on_only',
      title: '强烈建议随身',
      reason: '含精密电子器件或锂电池，托运有破损/失窃风险',
      action: '放于箱内顶层快取区，过安检需单独取出',
      basis: '民航运输服务实务规范',
    };
  }

  return {
    itemId: item.id,
    itemName: name,
    verdict: 'carry_on_ok',
    title: '合规可带',
    reason: '未触发当前交通方式的限带或禁运条款',
    action: '按物理属性（软硬/朝向）合理摆放',
    basis: '本地离线合规规则库',
  };
}

export function checkAllCompliance(items: Item[], suitcase: Suitcase, mode: TransportMode): ComplianceCheck[] {
  const checks = items.map((it) => checkItemCompliance(it, mode));

  // Extra suitcase dimension/weight checks
  const [ol, ow, oh] = suitcase.outerDims;
  if (mode === 'flight_standard' && (ol > 55 || ow > 40 || oh > 20)) {
    checks.unshift({
      itemId: suitcase.id,
      itemName: suitcase.name,
      verdict: 'checked_only',
      title: '箱体尺寸超登机标准',
      reason: `外廓 ${ol}×${ow}×${oh}cm 超出常见国内航司 55×40×20cm 登机标准`,
      action: '此箱需办理托运，请确认免费托运额',
      basis: '国内主流航司手提行李标准',
    });
  } else if (mode === 'hsr' && ol + ow + oh > 130) {
    checks.unshift({
      itemId: suitcase.id,
      itemName: suitcase.name,
      verdict: 'restricted',
      title: '三边之和超 130cm 提醒',
      reason: `外廓三边之和 ${ol + ow + oh}cm，动车组标准上限为 130cm`,
      action: '建议错峰乘车或改用 20/24 寸箱避免拦检补办',
      basis: '国铁集团 12306 行李尺寸规定',
    });
  }

  return checks.sort((a, b) => VERDICT_ORDER[a.verdict] - VERDICT_ORDER[b.verdict]);
}

export interface KeywordLookupResult {
  query: string;
  verdict: ComplianceVerdict;
  flightRule: string;
  hsrRule: string;
  metroRule: string;
  suggestion: string;
  basis: string;
}

const KEYWORD_RULES: Array<{
  pattern: RegExp;
  label: string;
  verdict: ComplianceVerdict;
  flightRule: string;
  hsrRule: string;
  metroRule: string;
  suggestion: string;
  basis: string;
}> = [
  {
    pattern: /充电宝|移动电源|power.?bank/i,
    label: '充电宝 / 锂电池',
    verdict: 'carry_on_only',
    flightRule: '≤100Wh 可随身；100–160Wh 需航司批准限带 2 块；严禁托运；无清晰额定能量标识禁止登机',
    hsrRule: '标识清晰、单块额定能量 ≤100Wh 可随身携带',
    metroRule: '正常自用数量可随身携带',
    suggestion: '务必提前看清背面 “Wh” 参数，别放在托运箱里！',
    basis: '民航局锂电池公告 / 12306 目录',
  },
  {
    pattern: /洗面奶|洁面|爽肤水|乳液|防晒霜|精华|洗发水|沐浴露|护理液/,
    label: '日常液态护肤品 / 护理液',
    verdict: 'restricted',
    flightRule: '随身单瓶容器 ≤100ml（看瓶身容量非剩余量），汇总装入 ≤1L 透明袋；超 100ml 必须托运',
    hsrRule: '非易燃日化品无严格 100ml 限制，正常自用可携带',
    metroRule: '正常自用包装可携带',
    suggestion: '飞机出差没买托运额，提前买 50–100ml 分装瓶或旅行装',
    basis: '民航局随身液态物品规定',
  },
  {
    pattern: /防晒喷雾|发胶|定型喷雾|补水喷雾|气雾|摩丝/,
    label: '压力喷雾罐',
    verdict: 'checked_only',
    flightRule: '严禁随身携带；符合自用条件的非易燃喷雾限托运，单体 ≤500ml 总量 ≤2L',
    hsrRule: '单体 ≤150ml，累计 ≤600ml，每种限带 1 件',
    metroRule: '含“易燃火焰”警告标识的压力罐严禁进地铁',
    suggestion: '防晒建议改用乳液状替代喷雾，飞机高铁地铁都省心',
    basis: '12306 与民航压力容器规定',
  },
  {
    pattern: /打火机|火柴|zippo/i,
    label: '打火机 / 火柴',
    verdict: 'prohibited',
    flightRule: '严禁随身携带，严禁托运（安检口需直接弃置）',
    hsrRule: '普通打火机限带 2 个，安全火柴限带 2 小盒',
    metroRule: '一般限带 2 个普通打火机（部分城市/特殊时期严控）',
    suggestion: '坐飞机直接不要带，免得在安检口被没收',
    basis: '民航局火种禁令 / 12306 目录',
  },
  {
    pattern: /剪刀|修眉刀|水果刀|瑞士军刀|菜刀|美工刀/,
    label: '刀具 / 锐器',
    verdict: 'checked_only',
    flightRule: '严禁随身携带登机，必须办理托运',
    hsrRule: '刀刃超过 60mm 禁止携带，日用小剪刀需低于规定尺寸',
    metroRule: '管制刀具与尖锐利器严禁进站',
    suggestion: '飞机一定要放托运箱；高铁/地铁出行直接不带或提前快递',
    basis: '民航/铁路/轨道交通安检条例',
  },
  {
    pattern: /白酒|红酒|啤酒|酒|茅台|五粮液/,
    label: '酒类饮品',
    verdict: 'checked_only',
    flightRule: '严禁随身携带；仅限托运：≤24° 不限、24°–70° 限带 5L、>70° 严禁托运（须原封包装）',
    hsrRule: '包装密封完好、标志清晰，24°–70° 累计不超过 3000ml（约 6 瓶）',
    metroRule: '散装酒禁入，部分城市对白酒携带限量要求严',
    suggestion: '酒水伴手礼务必原厂密封并加气泡柱防碎，放在托运箱中部软衣之间',
    basis: '民航与铁路酒精饮料携带规定',
  },
  {
    pattern: /指甲油|卸甲水|洗甲水|酒精|消毒液/,
    label: '易燃挥发液体（酒精/指甲油）',
    verdict: 'prohibited',
    flightRule: '75% 酒精禁止随身和托运；指甲油/去光剂等易燃品严格受限（≤20ml 去光剂）',
    hsrRule: '酒精消毒液禁止携带，建议改用独立包装酒精湿巾（不含流动液体）',
    metroRule: '散装酒精严禁进站',
    suggestion: '消毒一律换成独立包装酒精棉片/湿巾，安检丝滑通过',
    basis: '民航与铁路易燃物品禁令',
  },
  {
    pattern: /自热火锅|自热米饭|暖宝宝|发热包/,
    label: '自热食品 / 发热包',
    verdict: 'prohibited',
    flightRule: '发热包含遇水放热化学物质，严禁随身及托运',
    hsrRule: '含镁铝粉的发热包禁止携带乘车',
    metroRule: '部分地铁安检禁止携带未拆封发热包',
    suggestion: '出门别带自热火锅，高铁站/机场直接买泡面或热餐更安全',
    basis: '民航局及 12306 危险化学物质目录',
  },
  {
    pattern: /三脚架|自拍杆|登山杖|长柄伞/,
    label: '长条/硬质器材',
    verdict: 'checked_only',
    flightRule: '收起长度超 60cm 或头部带金属尖锐部分需托运',
    hsrRule: '单件三边之和 ≤130cm，避免尖锐端裸露伤人',
    metroRule: '需收拢妥善保管，避免阻碍通道',
    suggestion: '折叠收纳后能放进 20 寸箱的更稳妥，长款直接走托运',
    basis: '航司钝器与超大物品规则',
  },
];

export function evaluateItemByKeyword(query: string): KeywordLookupResult {
  const clean = query.trim();
  const hit = KEYWORD_RULES.find((r) => r.pattern.test(clean));
  if (hit) {
    return {
      query: clean || hit.label,
      verdict: hit.verdict,
      flightRule: hit.flightRule,
      hsrRule: hit.hsrRule,
      metroRule: hit.metroRule,
      suggestion: hit.suggestion,
      basis: hit.basis,
    };
  }
  return {
    query: clean,
    verdict: 'carry_on_ok',
    flightRule: '本地规则库未命中禁限带词条；如属液体请核对 ≤100ml，如含锂电池请核对 ≤100Wh 且仅限随身',
    hsrRule: '未命中铁路禁限带关键词，注意总重 ≤20kg 且三边之和 ≤130cm',
    metroRule: '未命中地铁违禁关键词，正常包裹安检即可',
    suggestion: '不确定时可对照包装上的“火焰/腐蚀/Wh/ml”标识二次确认（后续版本将支持拍照视觉大模型自动识图）',
    basis: '本地离线合规规则库（v0 规则兜底）',
  };
}
