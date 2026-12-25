import { describe, expect, it } from 'vitest';
import { SUITCASES, TRIP_TEMPLATES } from '../src/core/presets';
import { solvePacking } from '../src/core/solver';
import { checkAllCompliance, evaluateItemByKeyword } from '../src/core/compliance';
import { lookupBarcode } from '../src/core/barcode';
import { DEFAULT_SOP_INPUT, generateTripPlanFromSop, parsePromptToSop } from '../src/core/planner';
import { SAMPLE_TICKETS, buildLiveTimeline, parseTicketText } from '../src/core/ticket';
import {
  ECOMMERCE_SAMPLE_ORDER,
  HARDCASE_SAMPLE_KIT,
  PELICAN_1510_CASE,
  exportEvaBlueprintSvg,
  recommendMinimumCarton,
} from '../src/core/commercial';
import { buildOfflineForecast } from '../src/core/weather';
import {
  DEFAULT_WARDROBE,
  generateAestheticOutfits,
  scoreOutfitAesthetics,
  wardrobeGarmentsToPackingItems,
} from '../src/core/wardrobe';

describe('出行宝核心引擎确定性评测（packbench）', () => {
  it('大学生寒假返乡模板：零穿模、零越界、且自动执行鞋腔嵌套', () => {
    const tpl = TRIP_TEMPLATES.find((t) => t.id === 'student-home')!;
    const bag = SUITCASES.find((s) => s.id === tpl.suitcaseId)!;
    const plan = solvePacking(tpl.items, bag, tpl.mode);

    expect(plan.validation.valid).toBe(true);
    expect(plan.validation.errorCount).toBe(0);
    expect(plan.nestedPairs.length).toBeGreaterThanOrEqual(1);
    expect(plan.placements.length).toBeGreaterThanOrEqual(8);
  });

  it('3 天商务出差模板：全部物理合法，耗时 < 200ms', () => {
    const tpl = TRIP_TEMPLATES.find((t) => t.id === 'biz-3d')!;
    const bag = SUITCASES.find((s) => s.id === tpl.suitcaseId)!;
    const plan = solvePacking(tpl.items, bag, tpl.mode);

    expect(plan.validation.valid).toBe(true);
    expect(plan.solveTimeMs).toBeLessThan(200);
    expect(plan.totalMassKg).toBeLessThanOrEqual(bag.maxWeightKg);
  });

  it('银发休闲定制游（24寸托运箱 + 高铁规则）：物理校验通过', () => {
    const tpl = TRIP_TEMPLATES.find((t) => t.id === 'senior-leisure')!;
    const bag = SUITCASES.find((s) => s.id === tpl.suitcaseId)!;
    const plan = solvePacking(tpl.items, bag, tpl.mode);

    expect(plan.validation.valid).toBe(true);
    expect(plan.utilizationPct).toBeGreaterThan(20);
  });

  it('民航合规规则：120ml 洗面奶仅限托运，37Wh 充电宝仅限随身', () => {
    const tpl = TRIP_TEMPLATES.find((t) => t.id === 'student-home')!;
    const bag = SUITCASES.find((s) => s.id === 'carryon-20-std')!;
    const checks = checkAllCompliance(tpl.items, bag, 'flight_standard');

    const cleanser = checks.find((c) => c.itemName.includes('洁面乳'));
    const pb = checks.find((c) => c.itemName.includes('充电宝'));
    expect(cleanser?.verdict).toBe('checked_only');
    expect(pb?.verdict).toBe('carry_on_only');
  });

  it('违禁品关键词联查：防晒喷雾/打火机准确拦截', () => {
    const spray = evaluateItemByKeyword('防晒喷雾');
    const lighter = evaluateItemByKeyword('打火机');
    expect(spray.verdict).toBe('checked_only');
    expect(lighter.verdict).toBe('prohibited');
  });

  it('69 离线条码库：准确返回尺寸与合规参数', () => {
    const hit = lookupBarcode('6923450657812');
    expect(hit).toBeDefined();
    expect(hit?.liquidMl).toBe(120);
  });

  it('携程中级定制师 SOP 引擎：解析亲子需求并触发安全座椅校验', () => {
    const parsed = parsePromptToSop('一家三口带6岁孩子从上海去厦门 5 天 4 晚亲子游，坐飞机，预算 8000 元', DEFAULT_SOP_INPUT);
    expect(parsed.hasChildUnder10).toBe(true);
    expect(parsed.destination).toBe('厦门');
    const plan = generateTripPlanFromSop(parsed);
    expect(plan.sopChecks.some((c) => c.value.includes('安全座椅'))).toBe(true);
    expect(plan.suggestedItems.length).toBeGreaterThan(5);
  });

  it('票根解析与动态联动：识别廉航自动切换严苛箱型，延误自动重算倒计时', () => {
    const budget = parseTicketText(SAMPLE_TICKETS[1].text, true);
    expect(budget.code).toBe('9C8812');
    expect(budget.isBudgetAirline).toBe(true);

    const t0 = buildLiveTimeline(budget);
    const tDelayed = buildLiveTimeline({ ...budget, delayMin: 45 });
    expect(t0.recommendedMode).toBe('flight_budget');
    expect(tDelayed.minutesToDeparture - t0.minutesToDeparture).toBe(45);

    const hsr = parseTicketText(SAMPLE_TICKETS[2].text, true);
    expect(hsr.kind).toBe('hsr');
    expect(hsr.code).toBe('G1234');
  });

  it('B端商业模式一：电商多 SKU 订单自动推荐最小纸箱并降低抛重运费', () => {
    const rec = recommendMinimumCarton(ECOMMERCE_SAMPLE_ORDER);
    expect(rec.bestPlan.validation.valid).toBe(true);
    expect(rec.bestPlan.unpacked.length).toBe(0);
    expect(rec.bestVolWeightKg).toBeLessThan(rec.naiveVolWeightKg);
    expect(rec.freightSavedPct).toBeGreaterThan(15);
  });

  it('B端商业模式二：Pelican 器材安全箱完成防撞排布并生成可下载 EVA 切割 SVG', () => {
    const plan = solvePacking(HARDCASE_SAMPLE_KIT, PELICAN_1510_CASE, 'hsr');
    expect(plan.validation.valid).toBe(true);
    expect(plan.placements.length).toBe(HARDCASE_SAMPLE_KIT.length);
    const svg = exportEvaBlueprintSvg(plan);
    expect(svg).toContain('<svg');
    expect(svg).toContain('EVA 防撞泡棉');
  });

  it('天气审美穿搭引擎：拒绝强冲突配色、实现胶囊复用，并可直接通过 3D 物理装箱校验', () => {
    const dali = buildOfflineForecast('大理', 4);
    const result = generateAestheticOutfits(DEFAULT_WARDROBE, dali, 'old_money');

    expect(result.outfits.length).toBe(4);
    expect(result.reuseSavedCount).toBeGreaterThanOrEqual(4);
    for (const o of result.outfits) {
      expect(o.colorHarmonyScore).toBeGreaterThanOrEqual(82);
      // Every garment strictly belongs to the user's wardrobe
      for (const g of o.garments) {
        expect(DEFAULT_WARDROBE.some((w) => w.id === g.id)).toBe(true);
      }
    }

    // Verify warm+cool accent clash gets penalized vs monochrome earth
    const clashScore = scoreOutfitAesthetics(
      [
        DEFAULT_WARDROBE.find((w) => w.id === 'w-knit-burgundy')!,
        DEFAULT_WARDROBE.find((w) => w.id === 'w-shirt-blue')!,
      ],
      'old_money',
      dali.days[0]
    );
    const harmonyScore = scoreOutfitAesthetics(
      [
        DEFAULT_WARDROBE.find((w) => w.id === 'w-coat-camel')!,
        DEFAULT_WARDROBE.find((w) => w.id === 'w-knit-oat')!,
        DEFAULT_WARDROBE.find((w) => w.id === 'w-pants-wool')!,
      ],
      'old_money',
      dali.days[0]
    );
    expect(harmonyScore.score).toBeGreaterThan(clashScore.score + 20);

    // Bridge directly to 3D packer & verify zero physics errors
    const packItems = wardrobeGarmentsToPackingItems(result.uniqueGarments);
    const bag = SUITCASES.find((s) => s.id === 'carryon-20-std')!;
    const plan = solvePacking(packItems, bag, 'flight_standard');
    expect(plan.validation.valid).toBe(true);
  });
});
