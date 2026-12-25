import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudRain,
  CloudSun,
  Sun,
  Snowflake,
  Wind,
  Camera,
  Sparkles,
  Shirt,
  Trash2,
  Plus,
  ArrowRight,
  Loader2,
  RotateCcw,
  CheckCircle2,
  Palette,
} from 'lucide-react';
import {
  CITY_COORDS,
  CityWeatherForecast,
  DailyWeather,
  buildOfflineForecast,
  fetchCityWeather,
} from '../core/weather';
import {
  ColorFamily,
  DEFAULT_WARDROBE,
  FitSilhouette,
  GarmentSlot,
  STYLE_VIBE_LABELS,
  StyleVibe,
  WardrobeGarment,
  generateAestheticOutfits,
  loadWardrobe,
  saveWardrobe,
  wardrobeGarmentsToPackingItems,
} from '../core/wardrobe';
import { Item } from '../core/types';
import {
  AiConfig,
  aiAnalyzeWardrobePhoto,
  aiRefineOutfitCommentary,
  fileToDataUrl,
  isAiReady,
} from '../core/aiClient';

interface Props {
  aiConfig: AiConfig;
  onOpenAiSettings: () => void;
  onImportOutfitsToPacker: (items: Item[], city: string) => void;
}

const HOT_CITIES = ['大理', '成都', '北京', '上海', '三亚', '哈尔滨', '厦门', '东京'];

const SLOT_LABELS: Record<GarmentSlot, string> = {
  outer: '外套',
  top: '上衣/内搭',
  bottom: '下装',
  shoes: '鞋履',
  accessory: '配饰',
};

function WeatherIcon({ cond }: { cond: DailyWeather['condition'] }) {
  if (cond === 'sunny') return <Sun size={18} color="#f59e0b" />;
  if (cond === 'rainy') return <CloudRain size={18} color="#2563eb" />;
  if (cond === 'snowy') return <Snowflake size={18} color="#38bdf8" />;
  if (cond === 'windy') return <Wind size={18} color="#64748b" />;
  return <CloudSun size={18} color="#3b82f6" />;
}

export const WardrobeTab: React.FC<Props> = ({ aiConfig, onOpenAiSettings, onImportOutfitsToPacker }) => {
  const [city, setCity] = useState('大理');
  const [daysCount, setDaysCount] = useState(4);
  const [targetStyle, setTargetStyle] = useState<StyleVibe>('old_money');
  const [forecast, setForecast] = useState<CityWeatherForecast>(() => buildOfflineForecast('大理', 4));
  const [weatherLoading, setWeatherLoading] = useState(false);

  const [wardrobe, setWardrobe] = useState<WardrobeGarment[]>(() => loadWardrobe());
  const [photoLoading, setPhotoLoading] = useState(false);
  const [aiComment, setAiComment] = useState<string>('');
  const [aiCommentLoading, setAiCommentLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Manual quick-add garment form
  const [showAdd, setShowAdd] = useState(false);
  const [gName, setGName] = useState('');
  const [gSlot, setGSlot] = useState<GarmentSlot>('top');
  const [gColorName, setGColorName] = useState('燕麦色');
  const [gColorHex, setGColorHex] = useState('#d8cbb8');
  const [gColorFamily, setGColorFamily] = useState<ColorFamily>('earth');
  const [gFit, setGFit] = useState<FitSilhouette>('regular');

  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveWardrobe(wardrobe);
  }, [wardrobe]);

  const loadWeather = async (targetCity = city, targetDays = daysCount) => {
    setCity(targetCity);
    setDaysCount(targetDays);
    setWeatherLoading(true);
    setAiComment('');
    try {
      const res = await fetchCityWeather(targetCity, targetDays);
      setForecast(res);
    } finally {
      setWeatherLoading(false);
    }
  };

  useEffect(() => {
    // Initial live weather attempt (silently falls back to offline if blocked)
    loadWeather('大理', 4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const styling = useMemo(
    () => generateAestheticOutfits(wardrobe, forecast, targetStyle),
    [wardrobe, forecast, targetStyle]
  );

  const handleUploadWardrobePhoto = async (file: File) => {
    setErrorMsg(null);
    if (!isAiReady(aiConfig)) {
      onOpenAiSettings();
      return;
    }
    setPhotoLoading(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      const recognized = await aiAnalyzeWardrobePhoto(dataUrl, aiConfig);
      setWardrobe((prev) => [...recognized, ...prev]);
      setToast(`已从照片识别并入库 ${recognized.length} 件衣物：${recognized.map((r) => r.name).join('、')}`);
      setTimeout(() => setToast(null), 3500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '衣柜拍照识别失败');
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleManualAdd = () => {
    if (!gName.trim()) return;
    const item: WardrobeGarment = {
      id: `mw-${Date.now().toString(36)}`,
      name: gName.trim(),
      slot: gSlot,
      colorName: gColorName.trim() || '自定义色',
      colorHex: gColorHex,
      colorFamily: gColorFamily,
      silhouette: gFit,
      vibe: targetStyle,
      tempRange: gSlot === 'outer' ? [0, 16] : [8, 26],
      warmth: gSlot === 'outer' ? 4 : 2,
      dims: gSlot === 'shoes' ? [28, 18, 10] : gSlot === 'outer' ? [32, 23, 8] : [26, 20, 4.5],
      massKg: gSlot === 'shoes' ? 0.8 : gSlot === 'outer' ? 0.85 : 0.35,
      compressibilityK: gSlot === 'shoes' ? 1.0 : 1.8,
      isUserUploaded: true,
    };
    setWardrobe((prev) => [item, ...prev]);
    setGName('');
    setShowAdd(false);
    setToast(`已将「${item.name}」加入你的个人衣柜，右侧穿搭已实时重算`);
    setTimeout(() => setToast(null), 2600);
  };

  const handleAiStylistRefine = async () => {
    if (!isAiReady(aiConfig)) {
      onOpenAiSettings();
      return;
    }
    setAiCommentLoading(true);
    setErrorMsg(null);
    try {
      const lines = styling.outfits.map(
        (o) =>
          `${o.dayLabel}(${o.weather.tempMin}~${o.weather.tempMax}°C ${o.weather.conditionText}): ${o.garments
            .map((g) => `${g.name}[${g.colorName}]`)
            .join(' + ')}`
      );
      const comment = await aiRefineOutfitCommentary(
        forecast,
        STYLE_VIBE_LABELS[targetStyle].name,
        lines,
        aiConfig
      );
      setAiComment(comment);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI 造型师点评请求失败');
    } finally {
      setAiCommentLoading(false);
    }
  };

  const handleExportToPacker = () => {
    const packItems = wardrobeGarmentsToPackingItems(styling.uniqueGarments);
    onImportOutfitsToPacker(packItems, forecast.city);
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
        <div>
          <h1 className="section-heading">目的地天气 × 私人衣柜审美穿搭（胶囊衣橱引擎）</h1>
          <p className="section-sub" style={{ marginBottom: 0 }}>
            拍下自己衣柜里的衣服 → 结合目的地实时温差与降水 → 遵循三色原则与廓形比例自动搭出高级感 OOTD → 去重直通 3D 行李箱。
          </p>
        </div>
        <span className="chip chip-blue">
          {forecast.source === 'live_open_meteo' ? '已接入实时天气预报' : '本地气候引擎（离线可用）'}
        </span>
      </div>

      {toast && (
        <div className="alert-box alert-ok" style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          <CheckCircle2 size={16} /> {toast}
        </div>
      )}
      {errorMsg && (
        <div className="alert-box alert-warn" style={{ marginBottom: 12 }}>
          {errorMsg}
        </div>
      )}

      {/* Top Bar: Destination Weather + Aesthetic Style Selector */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 12 }}>
          <div style={{ minWidth: 160, flex: '0 1 200px' }}>
            <label className="field-label">目的地城市</label>
            <input
              className="input"
              list="city-options"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') loadWeather(city, daysCount); }}
              placeholder="输入城市名（如 大理/哈尔滨）"
            />
            <datalist id="city-options">
              {Object.keys(CITY_COORDS).map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <div style={{ width: 110 }}>
            <label className="field-label">出行天数</label>
            <select
              className="select"
              value={daysCount}
              onChange={(e) => loadWeather(city, Number(e.target.value))}
            >
              {[2, 3, 4, 5, 6].map((d) => (
                <option key={d} value={d}>{d} 天穿搭</option>
              ))}
            </select>
          </div>

          <button type="button" className="btn btn-primary" onClick={() => loadWeather(city, daysCount)} disabled={weatherLoading}>
            {weatherLoading ? <Loader2 size={14} /> : <CloudSun size={14} />}
            更新天气与穿搭
          </button>

          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {HOT_CITIES.map((c) => (
              <button
                key={c}
                type="button"
                className={`btn btn-sm ${city === c ? 'btn-primary' : ''}`}
                onClick={() => loadWeather(c, daysCount)}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Daily Weather Strip */}
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(6, forecast.days.length)}, minmax(120px, 1fr))`, gap: 8, marginBottom: 12 }}>
          {forecast.days.map((d) => (
            <div
              key={d.dayLabel}
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: 10,
                padding: '9px 11px',
                background: d.condition === 'rainy' || d.condition === 'snowy' ? '#eff6ff' : '#f8fafc',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <strong style={{ fontSize: 12.5 }}>{d.dayLabel} · {d.date}</strong>
                <WeatherIcon cond={d.condition} />
              </div>
              <div className="tabular" style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                {d.tempMin}° ~ {d.tempMax}°C
              </div>
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                {d.conditionText} · 降水 {d.rainProb}%
              </div>
            </div>
          ))}
        </div>

        <div className="alert-box alert-info" style={{ marginBottom: 12, fontSize: 12.5 }}>
          <strong>气候穿衣诊断：</strong>{forecast.summary}
        </div>

        {/* Aesthetic Style Picker */}
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Palette size={14} color="#2563eb" /> 审美风格偏好（算法按三色原则 + 廓形比例从你的衣柜精选，绝不随机混搭）
          </div>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            {(Object.keys(STYLE_VIBE_LABELS) as StyleVibe[]).map((v) => (
              <button
                key={v}
                type="button"
                className={`btn btn-sm ${targetStyle === v ? 'btn-primary' : ''}`}
                onClick={() => { setTargetStyle(v); setAiComment(''); }}
                title={STYLE_VIBE_LABELS[v].desc}
              >
                {STYLE_VIBE_LABELS[v].name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split: Left = User's Real Wardrobe | Right = Curated Daily Outfits + Packing Bridge */}
      <div className="pack-grid" style={{ gridTemplateColumns: '380px 1fr' }}>
        {/* Left: My Wardrobe */}
        <div className="card">
          <div className="card-title" style={{ flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <Shirt size={16} color="#2563eb" /> 我的衣柜（{wardrobe.length} 件）
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn btn-sm" onClick={() => setShowAdd((v) => !v)} title="手动添加一件">
                <Plus size={13} /> 手动
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => { setWardrobe(DEFAULT_WARDROBE); setToast('已恢复 14 件高审美示范衣柜'); setTimeout(() => setToast(null), 2200); }}
                title="重置示范衣柜"
              >
                <RotateCcw size={13} />
              </button>
            </div>
          </div>

          {/* Photo Capture CTA */}
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUploadWardrobePhoto(f);
            }}
          />
          <button
            type="button"
            className="btn btn-amber"
            style={{ width: '100%', marginBottom: 10 }}
            onClick={() => photoInputRef.current?.click()}
            disabled={photoLoading}
          >
            {photoLoading ? <Loader2 size={15} /> : <Camera size={15} />}
            {photoLoading ? '多模态 AI 正在识别衣柜单品与配色…' : '拍衣柜 / 上传衣服照片（AI 自动入库）'}
          </button>

          {showAdd && (
            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 10, padding: 10, marginBottom: 10 }}>
              <input className="input" placeholder="单品名（如：藏青羊绒大衣）" value={gName} onChange={(e) => setGName(e.target.value)} style={{ marginBottom: 6 }} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 6 }}>
                <select className="select" value={gSlot} onChange={(e) => setGSlot(e.target.value as GarmentSlot)}>
                  <option value="outer">外套</option>
                  <option value="top">上衣/内搭</option>
                  <option value="bottom">下装</option>
                  <option value="shoes">鞋履</option>
                  <option value="accessory">配饰</option>
                </select>
                <select className="select" value={gFit} onChange={(e) => setGFit(e.target.value as FitSilhouette)}>
                  <option value="slim">修身/贴身</option>
                  <option value="regular">直筒合身</option>
                  <option value="oversized">廓形/宽松</option>
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '44px 1fr 1fr', gap: 6, marginBottom: 6 }}>
                <input type="color" value={gColorHex} onChange={(e) => setGColorHex(e.target.value)} style={{ width: '100%', height: 34, border: '1px solid #cbd5e1', borderRadius: 8 }} />
                <input className="input" placeholder="色名" value={gColorName} onChange={(e) => setGColorName(e.target.value)} />
                <select className="select" value={gColorFamily} onChange={(e) => setGColorFamily(e.target.value as ColorFamily)}>
                  <option value="earth">大地/美拉德</option>
                  <option value="neutral_light">浅中性(白/米)</option>
                  <option value="neutral_dark">深中性(黑/灰/青)</option>
                  <option value="blue_denim">丹宁蓝</option>
                  <option value="accent_warm">暖点缀(红/棕)</option>
                  <option value="accent_cool">冷点缀(蓝/绿)</option>
                </select>
              </div>
              <button type="button" className="btn btn-primary btn-sm" style={{ width: '100%' }} onClick={handleManualAdd}>
                加入我的衣柜
              </button>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, maxHeight: 540, overflowY: 'auto', paddingRight: 2 }}>
            {wardrobe.map((g) => (
              <div key={g.id} className="item-row" style={{ cursor: 'default' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                  {g.imageUrl ? (
                    <img src={g.imageUrl} alt={g.name} style={{ width: 34, height: 34, objectFit: 'cover', borderRadius: 7, border: '1px solid #cbd5e1', flexShrink: 0 }} />
                  ) : (
                    <span
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 6,
                        background: g.colorHex,
                        border: '1.5px solid rgba(15,23,42,0.18)',
                        flexShrink: 0,
                      }}
                      title={g.colorName}
                    />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {g.name}
                      {g.isUserUploaded && <span className="chip chip-amber" style={{ marginLeft: 5, padding: '1px 6px', fontSize: 10 }}>我的实拍</span>}
                    </div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>
                      {SLOT_LABELS[g.slot]} · {g.colorName} · {g.tempRange[0]}~{g.tempRange[1]}°C
                      {g.waterResistant ? ' · 防泼水' : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ padding: 4, border: 'none', background: 'transparent', color: '#94a3b8' }}
                  onClick={() => setWardrobe((prev) => prev.filter((x) => x.id !== g.id))}
                  title="从衣柜移除"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Daily Aesthetic OOTDs + Capsule Packing Bridge */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card">
            <div className="card-title" style={{ flexWrap: 'wrap' }}>
              <span>为你量身搭配的 {styling.outfits.length} 日美学穿搭（100% 源自你的衣柜）</span>
              <button type="button" className="btn btn-sm btn-primary" onClick={handleAiStylistRefine} disabled={aiCommentLoading}>
                {aiCommentLoading ? <Loader2 size={13} /> : <Sparkles size={13} />}
                {aiCommentLoading ? '造型师点评中…' : 'AI 造型师深度点评'}
              </button>
            </div>

            {aiComment && (
              <div className="alert-box alert-info" style={{ marginBottom: 12, lineHeight: 1.55 }}>
                <strong>AI 私人造型师点评（{aiConfig.chatModel}）：</strong>{aiComment}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {styling.outfits.map((outfit) => (
                <div
                  key={outfit.dayLabel}
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: 12,
                    padding: 14,
                    background: '#f8fafc',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontSize: 15, color: '#0f172a' }}>{outfit.dayLabel}（{outfit.date}）</strong>
                      <span className="chip chip-slate">
                        {outfit.weather.conditionText} {outfit.weather.tempMin}°~{outfit.weather.tempMax}°C
                      </span>
                    </div>
                    <span className="chip chip-green tabular">审美和谐度 {outfit.colorHarmonyScore} / 100</span>
                  </div>

                  {/* Visual Color Palette Ribbon */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>本套色盘：</span>
                    <div style={{ display: 'inline-flex', borderRadius: 999, overflow: 'hidden', border: '1px solid #cbd5e1', height: 18 }}>
                      {outfit.colorPalette.map((cp) => (
                        <span key={cp.name} style={{ width: 28, background: cp.hex }} title={cp.name} />
                      ))}
                    </div>
                    <span style={{ fontSize: 11.5, color: '#475569' }}>
                      {outfit.colorPalette.map((c) => c.name).join(' + ')}
                    </span>
                  </div>

                  {/* Garment Pills */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 8, marginBottom: 10 }}>
                    {outfit.garments.map((g) => (
                      <div
                        key={g.id}
                        style={{
                          background: '#fff',
                          border: '1px solid #e2e8f0',
                          borderRadius: 9,
                          padding: '7px 9px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <span
                          style={{
                            width: 14,
                            height: 14,
                            borderRadius: 4,
                            background: g.colorHex,
                            border: '1px solid rgba(0,0,0,0.18)',
                            flexShrink: 0,
                          }}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {g.name}
                          </div>
                          <div style={{ fontSize: 10.5, color: '#64748b' }}>
                            {SLOT_LABELS[g.slot]} · {g.colorName}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div style={{ fontSize: 12.2, color: '#334155', background: '#fff', borderLeft: '3px solid #2563eb', padding: '6px 10px', borderRadius: 6 }}>
                    <strong>审美逻辑：</strong>{outfit.stylistComment}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Capsule Deduplication → 3D Suitcase Bridge */}
          <div className="card-dark">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 8 }}>
              <div style={{ fontSize: 15.5, fontWeight: 800, color: '#fff' }}>
                胶囊衣橱去重战绩：仅需带 <span style={{ color: '#fde68a' }}>{styling.uniqueGarments.length} 件</span>，少带 {styling.reuseSavedCount} 件！
              </div>
              <span className="chip chip-amber">一衣多穿 · 极致省箱体空间</span>
            </div>
            <div style={{ fontSize: 12.5, color: '#cbd5e1', marginBottom: 12 }}>
              去重清单：{styling.uniqueGarments.map((g) => g.name).join('、')}
            </div>
            <button type="button" className="btn btn-amber" style={{ width: '100%' }} onClick={handleExportToPacker}>
              一键把这 {styling.uniqueGarments.length} 件真实衣物导入 3D 行李箱求解 <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
