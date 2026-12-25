import React, { useMemo, useState } from 'react';
import {
  Box,
  Compass,
  ShieldCheck,
  MapPin,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Layers,
  AlertTriangle,
  CheckCircle2,
  Ticket,
  Settings,
  Package,
  Camera,
  Download,
  Sparkles,
  Shirt,
} from 'lucide-react';
import { Item, Suitcase, TransportMode } from './core/types';
import { CATEGORY_COLORS, SUITCASES, TRANSPORT_LABELS, TRIP_TEMPLATES } from './core/presets';
import { solvePacking } from './core/solver';
import {
  ECOMMERCE_SAMPLE_ORDER,
  HARDCASE_SAMPLE_KIT,
  PELICAN_1510_CASE,
  WorkspaceMode,
  exportEvaBlueprintSvg,
  recommendMinimumCarton,
} from './core/commercial';
import { AiConfig, isAiReady, loadAiConfig, saveAiConfig } from './core/aiClient';
import { Viewer3D } from './components/Viewer3D';
import { LayerView2D } from './components/LayerView2D';
import { TripPlannerTab } from './components/TripPlannerTab';
import { GuidesTab } from './components/GuidesTab';
import { ComplianceTab } from './components/ComplianceTab';
import { TicketLiveTab } from './components/TicketLiveTab';
import { AiSettingsModal } from './components/AiSettingsModal';
import { WardrobeTab } from './components/WardrobeTab';

type TabKey = 'packer' | 'wardrobe' | 'planner' | 'ticket' | 'compliance' | 'guides';

export function App() {
  const [tab, setTab] = useState<TabKey>('packer');
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('travel');
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => loadAiConfig());
  const [showAiModal, setShowAiModal] = useState(false);

  const [suitcaseId, setSuitcaseId] = useState<string>(TRIP_TEMPLATES[0].suitcaseId);
  const [transportMode, setTransportMode] = useState<TransportMode>(TRIP_TEMPLATES[0].mode);
  const [travelItems, setTravelItems] = useState<Item[]>(TRIP_TEMPLATES[0].items);
  const [ecomItems, setEcomItems] = useState<Item[]>(ECOMMERCE_SAMPLE_ORDER);
  const [hardcaseItems, setHardcaseItems] = useState<Item[]>(HARDCASE_SAMPLE_KIT);

  const [tolerancePct, setTolerancePct] = useState<number>(0.04);
  const [compartmentOverride, setCompartmentOverride] = useState<'single' | 'dual' | null>(null);
  const [viewMode, setViewMode] = useState<'both' | '2d' | '3d'>('both');
  const [activeStep, setActiveStep] = useState<number | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newL, setNewL] = useState('20');
  const [newW, setNewW] = useState('14');
  const [newH, setNewH] = useState('8');
  const [newMass, setNewMass] = useState('0.5');
  const [newRigidity, setNewRigidity] = useState<Item['rigidity']>('rigid');
  const [newFragile, setNewFragile] = useState(false);

  const activeItems = workspaceMode === 'travel' ? travelItems : workspaceMode === 'ecommerce' ? ecomItems : hardcaseItems;
  const setActiveItems = (updater: (prev: Item[]) => Item[]) => {
    if (workspaceMode === 'travel') setTravelItems(updater);
    else if (workspaceMode === 'ecommerce') setEcomItems(updater);
    else setHardcaseItems(updater);
  };

  const ecomRec = useMemo(() => recommendMinimumCarton(ecomItems), [ecomItems]);

  const suitcase: Suitcase = useMemo(() => {
    if (workspaceMode === 'ecommerce') return ecomRec.bestCarton;
    if (workspaceMode === 'hardcase') return PELICAN_1510_CASE;
    const base = SUITCASES.find((s) => s.id === suitcaseId) ?? SUITCASES[0];
    return {
      ...base,
      tolerancePct,
      compartmentMode: compartmentOverride ?? base.compartmentMode,
    };
  }, [workspaceMode, ecomRec.bestCarton, suitcaseId, tolerancePct, compartmentOverride]);

  const plan = useMemo(() => {
    if (workspaceMode === 'ecommerce') return ecomRec.bestPlan;
    return solvePacking(activeItems, suitcase, workspaceMode === 'travel' ? transportMode : 'hsr');
  }, [workspaceMode, ecomRec.bestPlan, activeItems, suitcase, transportMode]);

  const applyTemplate = (tplId: string) => {
    const tpl = TRIP_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    setWorkspaceMode('travel');
    setSuitcaseId(tpl.suitcaseId);
    setTransportMode(tpl.mode);
    setTravelItems(tpl.items.map((it) => ({ ...it })));
    setCompartmentOverride(null);
    setActiveStep(null);
  };

  const handleImportFromPlanner = (newItems: Item[], nextSuitcaseId: string, nextMode: TransportMode) => {
    setWorkspaceMode('travel');
    setTravelItems(newItems);
    setSuitcaseId(nextSuitcaseId);
    setTransportMode(nextMode);
    setActiveStep(null);
    setTab('packer');
  };

  const handleAddItem = () => {
    if (!newName.trim()) return;
    const it: Item = {
      id: `u-${Date.now().toString(36)}`,
      name: newName.trim(),
      category: newFragile ? 'fragile' : newRigidity === 'soft' ? 'clothing' : 'other',
      dims: [Math.max(2, Number(newL) || 15), Math.max(2, Number(newW) || 10), Math.max(1, Number(newH) || 5)],
      massKg: Math.max(0.05, Number(newMass) || 0.3),
      rigidity: newRigidity,
      compressibilityK: newRigidity === 'soft' ? 1.8 : 1,
      fragile: newFragile,
      orientationLock: workspaceMode === 'hardcase' ? 'flat_only' : 'none',
      accessPriority: 0.5,
      color: newFragile ? CATEGORY_COLORS.fragile : newRigidity === 'soft' ? CATEGORY_COLORS.clothing : CATEGORY_COLORS.other,
    };
    setActiveItems((prev) => [...prev, it]);
    setNewName('');
    setShowAdd(false);
  };

  const removeItem = (id: string) => {
    setActiveItems((prev) => prev.filter((it) => it.id !== id));
    setActiveStep(null);
  };

  const downloadEvaSvg = () => {
    const svg = exportEvaBlueprintSvg(plan);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chuxingbao-eva-blueprint-${Date.now().toString(36)}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const urgentCompliance =
    workspaceMode === 'travel'
      ? plan.complianceAlerts.filter(
          (c) => c.verdict === 'prohibited' || c.verdict === 'checked_only' || c.verdict === 'restricted'
        )
      : [];

  const aiReady = isAiReady(aiConfig);

  return (
    <div>
      {/* Command Header */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark">出</div>
            <div>
              <div className="brand-title">出行宝 ChuxingBao</div>
              <div className="brand-sub">AI 专家行程 Agent · 票根实时调度 · 物理级 3D 空间内核</div>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="主导航">
            <button type="button" className={`nav-btn ${tab === 'packer' ? 'active' : ''}`} onClick={() => setTab('packer')}>
              <Box size={15} /> 3D 空间引擎
            </button>
            <button type="button" className={`nav-btn ${tab === 'wardrobe' ? 'active' : ''}`} onClick={() => setTab('wardrobe')}>
              <Shirt size={15} /> 天气审美穿搭
            </button>
            <button type="button" className={`nav-btn ${tab === 'planner' ? 'active' : ''}`} onClick={() => setTab('planner')}>
              <Compass size={15} /> AI 定制规划
            </button>
            <button type="button" className={`nav-btn ${tab === 'ticket' ? 'active' : ''}`} onClick={() => setTab('ticket')}>
              <Ticket size={15} /> 票根实时进程
            </button>
            <button type="button" className={`nav-btn ${tab === 'compliance' ? 'active' : ''}`} onClick={() => setTab('compliance')}>
              <ShieldCheck size={15} /> 拍照识物 & 扫码
            </button>
            <button type="button" className={`nav-btn ${tab === 'guides' ? 'active' : ''}`} onClick={() => setTab('guides')}>
              <MapPin size={15} /> 首次出行指引
            </button>
          </nav>

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setShowAiModal(true)}
            style={{
              background: aiReady ? 'rgba(16, 185, 129, 0.16)' : 'rgba(245, 158, 11, 0.16)',
              borderColor: aiReady ? '#10b981' : '#f59e0b',
              color: aiReady ? '#6ee7b7' : '#fde68a',
            }}
          >
            {aiReady ? <Sparkles size={13} /> : <Settings size={13} />}
            {aiReady ? `真 AI · ${aiConfig.chatModel}` : '配置真 AI 模型'}
          </button>
        </div>
      </header>

      <main className="container">
        {tab === 'wardrobe' && (
          <WardrobeTab
            aiConfig={aiConfig}
            onOpenAiSettings={() => setShowAiModal(true)}
            onImportOutfitsToPacker={(outfitItems) => {
              setWorkspaceMode('travel');
              // Preserve essential non-clothing items (laptop/powerbank/toiletry/docs) and replace clothing/shoes with curated capsule wardrobe!
              setTravelItems((prev) => {
                const essentials = prev.filter((it) => it.category !== 'clothing' && it.category !== 'shoes');
                return [...outfitItems, ...essentials];
              });
              setActiveStep(null);
              setTab('packer');
            }}
          />
        )}
        {tab === 'planner' && (
          <TripPlannerTab
            aiConfig={aiConfig}
            onOpenAiSettings={() => setShowAiModal(true)}
            onImportToPacker={handleImportFromPlanner}
          />
        )}
        {tab === 'ticket' && (
          <TicketLiveTab
            aiConfig={aiConfig}
            onOpenAiSettings={() => setShowAiModal(true)}
            onApplyRuleToPacker={(nextSuitcaseId, nextMode) => {
              setWorkspaceMode('travel');
              setSuitcaseId(nextSuitcaseId);
              setTransportMode(nextMode);
              setActiveStep(null);
              setTab('packer');
            }}
          />
        )}
        {tab === 'guides' && <GuidesTab />}
        {tab === 'compliance' && (
          <ComplianceTab
            aiConfig={aiConfig}
            onOpenAiSettings={() => setShowAiModal(true)}
            onAddItemToPacker={(it) => {
              setWorkspaceMode('travel');
              setTravelItems((prev) => [...prev, it]);
              setActiveStep(null);
            }}
          />
        )}

        {tab === 'packer' && (
          <div>
            {/* Killer C-end / B-end 3-Mode Switcher for VC Demo */}
            <div
              className="card-dark"
              style={{
                marginBottom: 16,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontSize: 12, color: '#60a5fa', fontWeight: 700, marginBottom: 2 }}>
                  ONE ENGINE · THREE COMMERCIAL SCENARIOS（同一套 3D 物理约束内核一键切换）
                </div>
                <div style={{ fontSize: 18, fontWeight: 800, color: '#fff' }}>
                  {workspaceMode === 'travel'
                    ? 'C 端场景：个人智能行李装箱与民航合规'
                    : workspaceMode === 'ecommerce'
                    ? 'B 端高 ROI 场景：电商履约多 SKU 最小纸箱推荐（直降抛重运费）'
                    : 'B 端高客单场景：摄影/无人机硬箱 EVA 泡棉 CNC 切割排布'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${workspaceMode === 'travel' ? 'btn-primary' : ''}`}
                  onClick={() => { setWorkspaceMode('travel'); setActiveStep(null); }}
                >
                  <Box size={14} /> 个人出行箱
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${workspaceMode === 'ecommerce' ? 'btn-amber' : ''}`}
                  onClick={() => { setWorkspaceMode('ecommerce'); setActiveStep(null); }}
                >
                  <Package size={14} /> 电商选箱 ROI
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${workspaceMode === 'hardcase' ? 'btn-primary' : ''}`}
                  onClick={() => { setWorkspaceMode('hardcase'); setActiveStep(null); }}
                >
                  <Camera size={14} /> 器材箱 EVA 切割
                </button>
              </div>
            </div>

            {/* Mode-Specific Live Commercial KPI Banner */}
            {workspaceMode === 'ecommerce' && (
              <div className="alert-box alert-ok" style={{ marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <strong>自动推荐最小可行外箱：{ecomRec.bestCarton.name}（{ecomRec.bestCarton.subtitle}）</strong>
                  <div style={{ fontSize: 12, marginTop: 2 }}>
                    对比仓储人工默认大箱（{ecomRec.naiveCarton.name}，抛重 {ecomRec.naiveVolWeightKg}kg），抛重降至 <strong>{ecomRec.bestVolWeightKg}kg</strong>，预计单单节省 <strong>¥{ecomRec.perOrderSavedRmb}</strong>（降本 <strong>{ecomRec.freightSavedPct}%</strong>）！
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {ecomRec.allTried.map((t) => (
                    <span key={t.carton.id} className={`chip ${t.carton.id === ecomRec.bestCarton.id ? 'chip-green' : t.fitsAll ? 'chip-blue' : 'chip-slate'}`}>
                      {t.carton.name.slice(0, 5)}：{t.fitsAll ? `${t.utilizationPct.toFixed(0)}%` : '装不下'}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {workspaceMode === 'hardcase' && (
              <div className="alert-box alert-info" style={{ marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <strong>Pelican 1510 级器材安全箱 · 已启用 +8% EVA 防撞隔离壁厚</strong>
                  <div style={{ fontSize: 12, marginTop: 2 }}>
                    所有设备自动锁定平放、严禁叠加承重；可直接导出 1:1 比例矢量 SVG 图纸导入激光切割机加工泡棉内衬。
                  </div>
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={downloadEvaSvg}>
                  <Download size={14} /> 导出 EVA 切割 SVG 图纸
                </button>
              </div>
            )}

            {/* Key Metrics Row */}
            <div className="metrics-row">
              <div className="metric-box">
                <div className="metric-label">有效容积利用率</div>
                <div className="metric-value tabular" style={{ color: '#2563eb' }}>
                  {plan.utilizationPct.toFixed(1)}%
                </div>
                <div className="metric-sub tabular">
                  已用 {plan.packedVolumeL.toFixed(1)}L / 净容积 {plan.containerVolumeL.toFixed(1)}L
                </div>
              </div>
              <div className="metric-box">
                <div className="metric-label">预估总重 / 限重</div>
                <div
                  className="metric-value tabular"
                  style={{ color: plan.totalMassKg > suitcase.maxWeightKg ? '#dc2626' : '#0f172a' }}
                >
                  {plan.totalMassKg.toFixed(2)} <span style={{ fontSize: 14, fontWeight: 600 }}>/ {suitcase.maxWeightKg} kg</span>
                </div>
                <div className="metric-sub">
                  {plan.totalMassKg > suitcase.maxWeightKg ? '已超限重，建议转移重物' : '符合当前容器承重标准'}
                </div>
              </div>
              <div className="metric-box">
                <div className="metric-label">确定性物理校验</div>
                <div className="metric-value tabular" style={{ color: plan.validation.valid ? '#059669' : '#dc2626' }}>
                  {plan.validation.valid ? '0 穿模通过' : '发现冲突'}
                </div>
                <div className="metric-sub tabular">
                  底面支撑 {(plan.validation.avgSupportRatio * 100).toFixed(0)}% · 耗时 {plan.solveTimeMs}ms
                </div>
              </div>
              <div className="metric-box">
                <div className="metric-label">{workspaceMode === 'ecommerce' ? '单单预估降本' : '滚轮端质心偏移'}</div>
                <div className="metric-value tabular" style={{ color: '#059669' }}>
                  {workspaceMode === 'ecommerce'
                    ? `-${ecomRec.freightSavedPct}%`
                    : `${plan.validation.comWheelBiasPct >= 0 ? '+' : ''}${plan.validation.comWheelBiasPct.toFixed(1)}%`}
                </div>
                <div className="metric-sub">
                  {workspaceMode === 'ecommerce'
                    ? `每万单省运费约 ¥${Math.round(ecomRec.perOrderSavedRmb * 10000).toLocaleString()}`
                    : plan.validation.comWheelBiasPct >= 0
                    ? '重心靠轮端，拖行不倒'
                    : '重心偏手端，建议下放重物'}
                </div>
              </div>
            </div>

            {/* Main Workspace Grid */}
            <div className="pack-grid">
              {/* Left Sidebar */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {workspaceMode === 'travel' && (
                  <div className="card">
                    <div className="card-title">1. 箱型与合规配置</div>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 10 }}>
                      {TRIP_TEMPLATES.map((tpl) => (
                        <button key={tpl.id} type="button" className="btn btn-sm" onClick={() => applyTemplate(tpl.id)}>
                          {tpl.name.slice(0, 7)}
                        </button>
                      ))}
                    </div>

                    <label className="field-label">选择行李箱 / 背包</label>
                    <select className="select" value={suitcaseId} onChange={(e) => { setSuitcaseId(e.target.value); setCompartmentOverride(null); }}>
                      {SUITCASES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}（净 {s.dims.join('×')}cm / {s.maxWeightKg}kg）
                        </option>
                      ))}
                    </select>

                    <label className="field-label" style={{ marginTop: 10 }}>交通合规规则集</label>
                    <select className="select" value={transportMode} onChange={(e) => setTransportMode(e.target.value as TransportMode)}>
                      {(Object.keys(TRANSPORT_LABELS) as TransportMode[]).map((k) => (
                        <option key={k} value={k}>{TRANSPORT_LABELS[k].name}</option>
                      ))}
                    </select>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                      <span style={{ fontSize: 12, fontWeight: 600 }}>仓体结构</span>
                      <div className="seg">
                        <button type="button" className={`seg-btn ${suitcase.compartmentMode === 'single' ? 'active' : ''}`} onClick={() => setCompartmentOverride('single')}>单仓</button>
                        <button type="button" className={`seg-btn ${suitcase.compartmentMode === 'dual' ? 'active' : ''}`} onClick={() => setCompartmentOverride('dual')}>对开双仓</button>
                      </div>
                    </div>

                    <div style={{ marginTop: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 3 }}>
                        <span style={{ fontWeight: 600 }}>安全尺寸冗余</span>
                        <strong className="tabular" style={{ color: '#2563eb' }}>+{Math.round(tolerancePct * 100)}%</strong>
                      </div>
                      <input type="range" min={0} max={0.07} step={0.01} value={tolerancePct} onChange={(e) => setTolerancePct(Number(e.target.value))} style={{ width: '100%' }} />
                    </div>
                  </div>
                )}

                <div className="card">
                  <div className="card-title">
                    <span>{workspaceMode === 'travel' ? '2. 物品清单' : '当前待装物品'}（{activeItems.length} 件）</span>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAdd((v) => !v)}>
                      <Plus size={14} /> 添加
                    </button>
                  </div>

                  {showAdd && (
                    <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                      <input className="input" placeholder="物品名称" value={newName} onChange={(e) => setNewName(e.target.value)} style={{ marginBottom: 6 }} />
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5, marginBottom: 6 }}>
                        <input className="input" type="number" placeholder="长cm" value={newL} onChange={(e) => setNewL(e.target.value)} />
                        <input className="input" type="number" placeholder="宽cm" value={newW} onChange={(e) => setNewW(e.target.value)} />
                        <input className="input" type="number" placeholder="高cm" value={newH} onChange={(e) => setNewH(e.target.value)} />
                        <input className="input" type="number" step="0.1" placeholder="kg" value={newMass} onChange={(e) => setNewMass(e.target.value)} />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <select className="select" style={{ width: 'auto' }} value={newRigidity} onChange={(e) => setNewRigidity(e.target.value as Item['rigidity'])}>
                          <option value="rigid">刚性硬物</option>
                          <option value="semi">半刚性</option>
                          <option value="soft">柔软可压缩</option>
                        </select>
                        <label style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <input type="checkbox" checked={newFragile} onChange={(e) => setNewFragile(e.target.checked)} /> 易碎
                        </label>
                        <button type="button" className="btn btn-primary btn-sm" onClick={handleAddItem}>确认</button>
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 370, overflowY: 'auto', paddingRight: 2 }}>
                    {activeItems.map((it) => {
                      const placed = plan.placements.find((p) => p.itemId === it.id);
                      const isActive = placed && activeStep === placed.step;
                      return (
                        <div
                          key={it.id}
                          className={`item-row ${isActive ? 'active' : ''}`}
                          onClick={() => placed && setActiveStep(placed.step)}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            <span className="color-dot" style={{ background: it.color || CATEGORY_COLORS[it.category] }} />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {placed ? `#${placed.step} ` : ''}{it.name}
                              </div>
                              <div style={{ fontSize: 11, color: '#64748b' }} className="tabular">
                                {it.dims.join('×')}cm · {it.massKg}kg
                                {it.liquidMl ? ` · ${it.liquidMl}ml` : ''}
                                {it.batteryWh ? ` · ${it.batteryWh}Wh` : ''}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ padding: 4, border: 'none', background: 'transparent', color: '#94a3b8' }}
                            onClick={(e) => { e.stopPropagation(); removeItem(it.id); }}
                            title="移除"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Main Area */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="card">
                  <div className="card-title" style={{ flexWrap: 'wrap' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <Layers size={16} color="#2563eb" /> 展台级 3D 飞入动画 + 2D 分层图
                      <span className="chip chip-blue">优选：{plan.strategy}</span>
                    </span>
                    <div className="seg">
                      <button type="button" className={`seg-btn ${viewMode === 'both' ? 'active' : ''}`} onClick={() => setViewMode('both')}>双视图</button>
                      <button type="button" className={`seg-btn ${viewMode === '3d' ? 'active' : ''}`} onClick={() => setViewMode('3d')}>仅 3D</button>
                      <button type="button" className={`seg-btn ${viewMode === '2d' ? 'active' : ''}`} onClick={() => setViewMode('2d')}>仅 2D 分层</button>
                    </div>
                  </div>

                  {(viewMode === 'both' || viewMode === '3d') && (
                    <Viewer3D
                      suitcase={suitcase}
                      placements={plan.placements}
                      activeStep={activeStep}
                      com={plan.validation.com}
                      workspaceMode={workspaceMode}
                      onSelectStep={setActiveStep}
                    />
                  )}

                  <div className="step-bar">
                    <button type="button" className="btn btn-sm" onClick={() => setActiveStep(null)} style={{ fontWeight: activeStep === null ? 700 : 500 }}>
                      显示全部
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => setActiveStep((s) => (s === null ? 1 : Math.max(1, s - 1)))}>
                      <ChevronLeft size={14} /> 上一步
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveStep((s) => (s === null ? 1 : Math.min(plan.placements.length, s + 1)))}>
                      下一步（飞入演示） <ChevronRight size={14} />
                    </button>
                    <span style={{ fontSize: 12.5, color: '#334155', marginLeft: 4 }}>
                      {activeStep === null
                        ? `共 ${plan.placements.length} 步，点击「下一步」触发 3D 飞入装箱动画`
                        : (() => {
                            const cur = plan.placements.find((p) => p.step === activeStep);
                            return cur
                              ? `第 ${cur.step}/${plan.placements.length} 步：将【${cur.name}】放入${cur.layer === 'bottom' ? '底层' : cur.layer === 'middle' ? '中层' : '顶层'}`
                              : '';
                          })()}
                    </span>
                  </div>

                  {(viewMode === 'both' || viewMode === '2d') && (
                    <div style={{ marginTop: 16 }}>
                      <LayerView2D suitcase={suitcase} placements={plan.placements} activeStep={activeStep} onSelectStep={setActiveStep} />
                    </div>
                  )}
                </div>

                {/* Diagnostics */}
                <div className="alert-list">
                  {plan.nestedPairs.length > 0 && (
                    <div className="alert-box alert-info" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <CheckCircle2 size={16} />
                      <span>
                        <strong>已自动执行腔体嵌套省空间：</strong>
                        {plan.nestedPairs.map((np) => `「${np.childName}」塞入「${np.hostName}」`).join('；')}
                      </span>
                    </div>
                  )}

                  {plan.unpacked.length > 0 && (
                    <div className="alert-box alert-error">
                      <div style={{ fontWeight: 700, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <AlertTriangle size={15} /> 诚实报告：以下 {plan.unpacked.length} 件当前装不下
                      </div>
                      {plan.unpacked.map((u) => (
                        <div key={u.itemId} style={{ marginTop: 3 }}>
                          • <strong>{u.name}</strong>（{u.dims.join('×')}cm）— {u.suggestion}
                        </div>
                      ))}
                    </div>
                  )}

                  {urgentCompliance.length > 0 && (
                    <div className="alert-box alert-warn">
                      <div style={{ fontWeight: 700, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <ShieldCheck size={15} /> 当前交通方式合规提醒（{urgentCompliance.length} 项）
                      </div>
                      {urgentCompliance.map((c) => (
                        <div key={`${c.itemId}-${c.title}`} style={{ marginTop: 3 }}>
                          • <strong>{c.itemName}</strong>：【{c.title}】{c.action}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {showAiModal && (
        <AiSettingsModal
          config={aiConfig}
          onSave={(cfg) => {
            setAiConfig(cfg);
            saveAiConfig(cfg);
          }}
          onClose={() => setShowAiModal(false)}
        />
      )}
    </div>
  );
}

export default App;
