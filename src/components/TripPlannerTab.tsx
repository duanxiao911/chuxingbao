import React, { useState } from 'react';
import { Award, ArrowRight, CheckCircle2, Compass, Sparkles, Loader2, Settings } from 'lucide-react';
import { CtripSopInput, Item, TransportMode, TripPlan } from '../core/types';
import { DEFAULT_SOP_INPUT, generateTripPlanFromSop, parsePromptToSop } from '../core/planner';
import { AiConfig, aiGenerateTripPlan, isAiReady } from '../core/aiClient';

interface Props {
  aiConfig: AiConfig;
  onOpenAiSettings: () => void;
  onImportToPacker: (items: Item[], suitcaseId: string, mode: TransportMode) => void;
}

const QUICK_PROMPTS = [
  '寒假从上海回成都 5 天 4 晚，大学生一个人坐飞机，预算 3500 元，带微单和笔记本',
  '带膝盖不好的 68 岁母亲从上海去大理 4 天 3 晚慢节奏养生游，坐飞机且需携带便携呼吸机，预算 6000 元',
  '从上海去北京 3 天 2 晚商务出差，坐高铁，预算 5000 元，免托运轻装',
  '一家三口带 5 岁孩子从上海去厦门 5 天 4 晚亲子游，坐飞机，预算 8000 元',
];

export const TripPlannerTab: React.FC<Props> = ({ aiConfig, onOpenAiSettings, onImportToPacker }) => {
  const [sop, setSop] = useState<CtripSopInput>(DEFAULT_SOP_INPUT);
  const [plan, setPlan] = useState<TripPlan>(() => generateTripPlanFromSop(DEFAULT_SOP_INPUT));
  const [loading, setLoading] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const aiReady = isAiReady(aiConfig);

  const handleGenerate = async (text?: string) => {
    const src = text ?? sop.promptText;
    const parsed = parsePromptToSop(src, sop);
    setSop(parsed);
    setErrMsg(null);
    setLoading(true);
    try {
      const res = await aiGenerateTripPlan(src, parsed, aiConfig);
      setPlan(res.plan);
    } catch (err) {
      setErrMsg(`${err instanceof Error ? err.message : 'AI 调用异常'} — 已自动降级为本地 SOP 引擎生成`);
      setPlan(generateTripPlanFromSop(parsed));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div>
          <h1 className="section-heading">AI 定制规划 · 携程中级定制师 10 步 SOP Agent</h1>
          <p className="section-sub" style={{ marginBottom: 0 }}>
            将持证定制师的「首呼需求挖掘 → 特殊人群保障 → 交通衔接 → 预算匹配」方法论注入大模型，任意复杂需求秒出行程并直通 3D 装箱。
          </p>
        </div>
        <div className="card" style={{ padding: '8px 13px', display: 'flex', alignItems: 'center', gap: 9, borderColor: '#fde68a', background: '#fffbeb' }}>
          <Award size={18} color="#b45309" />
          <div style={{ fontSize: 12 }}>
            <div style={{ fontWeight: 700, color: '#92400e' }}>携程旅行定制师（中级）认证驱动</div>
            <div style={{ color: '#b45309' }}>证书编号：1XDZ012085 · 民航运输服务专业</div>
          </div>
        </div>
      </div>

      {/* Natural Language AI Input */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-title" style={{ flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Sparkles size={16} color="#2563eb" /> 一句话描述任意复杂需求（支持特殊人群 / 医疗器械 / 预算约束）
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {aiReady ? (
              <span className="chip chip-green">真 AI Agent 就绪 · {aiConfig.chatModel}</span>
            ) : (
              <button type="button" className="btn btn-sm btn-amber" onClick={onOpenAiSettings}>
                <Settings size={13} /> 当前离线规则模式 · 点击配置真 AI Key
              </button>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: 1, minWidth: 260 }}
            value={sop.promptText}
            onChange={(e) => setSop({ ...sop, promptText: e.target.value })}
            onKeyDown={(e) => { if (e.key === 'Enter' && !loading) handleGenerate(); }}
            placeholder="例如：带膝盖不好的老人从上海去大理 4 天，需带呼吸机，预算 6000 元"
          />
          <button type="button" className="btn btn-primary" onClick={() => handleGenerate()} disabled={loading}>
            {loading ? <Loader2 size={15} /> : <Compass size={15} />}
            {loading ? 'AI 定制师规划中…' : '生成定制方案'}
          </button>
        </div>

        {errMsg && <div className="alert-box alert-warn" style={{ marginTop: 10 }}>{errMsg}</div>}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
          {QUICK_PROMPTS.map((qp, idx) => (
            <button
              key={idx}
              type="button"
              className="btn btn-sm"
              style={{ fontWeight: 500, color: '#475569' }}
              onClick={() => handleGenerate(qp)}
              disabled={loading}
            >
              案例 {idx + 1}：{qp.slice(0, 20)}…
            </button>
          ))}
        </div>
      </div>

      {/* Output Grid */}
      <div className="two-col" style={{ alignItems: 'start' }}>
        <div className="card">
          <div style={{ marginBottom: 10 }}>
            <span className="chip chip-amber" style={{ marginBottom: 6 }}>{plan.badge}</span>
            <h2 style={{ margin: '4px 0', fontSize: 18 }}>{plan.title}</h2>
            <p style={{ margin: 0, fontSize: 12.5, color: '#64748b' }}>{plan.summary}</p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
            {plan.days.map((d) => (
              <div key={d.day} style={{ border: '1px solid #e2e8f0', borderRadius: 11, padding: 12, background: '#f8fafc' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 8 }}>
                  <strong style={{ fontSize: 13.5, color: '#0f172a' }}>DAY {d.day}：{d.title}</strong>
                  <span className="chip chip-slate">{d.hotel}</span>
                </div>
                <div style={{ fontSize: 11.5, color: '#2563eb', marginBottom: 8 }}>{d.transportNote}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {d.slots.map((s, i) => (
                    <div key={i} style={{ fontSize: 12.2, display: 'flex', gap: 8 }}>
                      <span className="tabular" style={{ color: '#64748b', minWidth: 82, fontWeight: 600 }}>{s.time}</span>
                      <div>
                        <span style={{ color: '#0f172a', fontWeight: 600 }}>{s.activity}</span>
                        <span style={{ color: '#64748b' }}> — {s.tip}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card">
            <div className="card-title">携程中级定制师 SOP 硬规则校验</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {plan.sopChecks.map((c, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12.5 }}>
                  <CheckCircle2 size={16} color="#059669" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong style={{ color: '#0f172a' }}>{c.label}：</strong>
                    <span style={{ color: '#475569' }}>{c.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-title">
              <span>参考预算明细（人均）</span>
              <span className="tabular" style={{ color: '#2563eb' }}>¥{plan.totalBudgetPerPerson.toLocaleString()}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {plan.budgetBreakdown.map((b, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, paddingBottom: 6, borderBottom: '1px dashed #e2e8f0' }}>
                  <span>
                    <strong>{b.category}</strong> <span style={{ color: '#64748b' }}>· {b.note}</span>
                  </span>
                  <span className="tabular" style={{ fontWeight: 700 }}>¥{b.amount.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card-dark">
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>一键联动 3D 物理级装箱引擎</div>
            <div style={{ fontSize: 12.5, color: '#cbd5e1', marginBottom: 12 }}>
              已由定制方案派生 <strong style={{ color: '#fde68a' }}>{plan.suggestedItems.length} 件结构化行李（含尺寸/重量/合规属性）</strong>，点击直通 3D 装箱与物理校验。
            </div>
            <button
              type="button"
              className="btn btn-amber"
              style={{ width: '100%' }}
              onClick={() =>
                onImportToPacker(plan.suggestedItems, plan.recommendedSuitcaseId, plan.recommendedTransportMode)
              }
            >
              导入清单并生成 3D 装箱方案 <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
