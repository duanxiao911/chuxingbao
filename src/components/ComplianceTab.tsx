import React, { useRef, useState } from 'react';
import { ScanBarcode, Search, ShieldAlert, Plus, CheckCircle2, Camera, Loader2, Upload, Sparkles } from 'lucide-react';
import { evaluateItemByKeyword } from '../core/compliance';
import {
  OFFLINE_BARCODE_DB,
  lookupBarcode,
  loadUserBarcodes,
  saveUserBarcode,
  productToItem,
} from '../core/barcode';
import { BarcodeProduct, Item } from '../core/types';
import { CATEGORY_COLORS } from '../core/presets';
import { AiConfig, VisionItemAnalysis, aiAnalyzeItemImage, fileToDataUrl, isAiReady } from '../core/aiClient';
import { BarcodeCameraModal } from './BarcodeCameraModal';

interface Props {
  aiConfig: AiConfig;
  onOpenAiSettings: () => void;
  onAddItemToPacker: (item: Item) => void;
}

const QUICK_KEYWORDS = ['充电宝', '防晒喷雾', '洗面奶', '修眉刀', '白酒', '自热火锅', '打火机', '三脚架'];

export const ComplianceTab: React.FC<Props> = ({ aiConfig, onOpenAiSettings, onAddItemToPacker }) => {
  const [kw, setKw] = useState('防晒喷雾');
  const [result, setResult] = useState(() => evaluateItemByKeyword('防晒喷雾'));
  const [barcodeInput, setBarcodeInput] = useState('6923450657812');
  const [barcodeHit, setBarcodeHit] = useState<BarcodeProduct | null>(() => lookupBarcode('6923450657812') ?? null);
  const [barcodeNotFound, setBarcodeNotFound] = useState(false);
  const [userDb, setUserDb] = useState<BarcodeProduct[]>(() => loadUserBarcodes());
  const [toast, setToast] = useState<string | null>(null);
  const [showCam, setShowCam] = useState(false);

  // Vision AI upload state
  const fileRef = useRef<HTMLInputElement>(null);
  const [visionLoading, setVisionLoading] = useState(false);
  const [visionPreview, setVisionPreview] = useState<string | null>(null);
  const [visionResult, setVisionResult] = useState<VisionItemAnalysis | null>(null);
  const [visionError, setVisionError] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newMl, setNewMl] = useState('');

  const handleLookupKw = (q?: string) => {
    const query = q ?? kw;
    setKw(query);
    setResult(evaluateItemByKeyword(query));
  };

  const handleBarcodeSearch = (code?: string) => {
    const c = code ?? barcodeInput;
    setBarcodeInput(c);
    const hit = lookupBarcode(c);
    if (hit) {
      setBarcodeHit(hit);
      setBarcodeNotFound(false);
    } else {
      setBarcodeHit(null);
      setBarcodeNotFound(true);
    }
  };

  const handleSaveCustomBarcode = () => {
    if (!barcodeInput.trim() || !newName.trim()) return;
    const ml = newMl ? Number(newMl) : undefined;
    const prod: BarcodeProduct = {
      barcode: barcodeInput.trim(),
      name: newName.trim(),
      brand: '个人常带记忆库',
      category: ml ? 'liquid' : 'other',
      dims: ml ? [15, 6, 5] : [16, 10, 6],
      massKg: ml ? Math.max(0.1, ml / 1000 + 0.05) : 0.25,
      rigidity: 'semi',
      orientationLock: ml ? 'this_side_up' : 'none',
      liquidMl: ml,
      note: '用户首次扫码确认，已沉淀至本地库',
    };
    const nextDb = saveUserBarcode(prod);
    setUserDb(nextDb);
    setBarcodeHit(prod);
    setBarcodeNotFound(false);
    setNewName('');
    setNewMl('');
    setToast(`已将「${prod.name}」记忆到本地条码库，下次扫码秒识别`);
    setTimeout(() => setToast(null), 3000);
  };

  const handleAddProduct = (prod: BarcodeProduct) => {
    onAddItemToPacker(productToItem(prod));
    setToast(`已将「${prod.name}」加入 3D 装箱清单`);
    setTimeout(() => setToast(null), 2600);
  };

  const handleVisionUpload = async (file: File) => {
    setVisionError(null);
    setVisionResult(null);
    setVisionLoading(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      setVisionPreview(dataUrl);
      const res = await aiAnalyzeItemImage(dataUrl, aiConfig);
      setVisionResult(res);
    } catch (err) {
      setVisionError(err instanceof Error ? err.message : '视觉识别失败');
    } finally {
      setVisionLoading(false);
    }
  };

  const addVisionItemToPacker = () => {
    if (!visionResult) return;
    onAddItemToPacker({
      id: `vis-${Date.now().toString(36)}`,
      name: visionResult.name,
      category: visionResult.category,
      dims: visionResult.dims,
      massKg: visionResult.massKg,
      rigidity: visionResult.rigidity,
      compressibilityK: visionResult.rigidity === 'soft' ? 1.8 : 1,
      fragile: visionResult.fragile,
      orientationLock: visionResult.orientationLock,
      accessPriority: 0.75,
      liquidMl: visionResult.liquidMl,
      batteryWh: visionResult.batteryWh,
      isAerosol: visionResult.isAerosol,
      isSharp: visionResult.isSharp,
      color: CATEGORY_COLORS[visionResult.category] || '#2563eb',
    });
    setToast(`已将视觉识别物品「${visionResult.name}」加入 3D 装箱引擎`);
    setTimeout(() => setToast(null), 2800);
  };

  const verdictBadge = (v: string) => {
    if (v === 'prohibited') return <span className="chip chip-red">严禁携带</span>;
    if (v === 'checked_only') return <span className="chip chip-amber">仅限托运</span>;
    if (v === 'carry_on_only') return <span className="chip chip-blue">仅限随身</span>;
    if (v === 'restricted') return <span className="chip chip-amber">限量/条件携带</span>;
    return <span className="chip chip-green">合规可带</span>;
  };

  return (
    <div>
      <h1 className="section-heading">多模态违禁品识别 & 真实摄像头条码秒录</h1>
      <p className="section-sub">
        拍照识瓶身/疑似违禁品（调用你的多模态视觉模型）+ 摄像头直扫 69 商品条码 + 民航/高铁/地铁三端离线权威联查。
      </p>

      {toast && (
        <div className="alert-box alert-ok" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
          <CheckCircle2 size={16} /> {toast}
        </div>
      )}

      {/* Top Vision AI Banner Card */}
      <div className="card-dark" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 15.5, fontWeight: 700 }}>
            <Sparkles size={17} color="#fde68a" /> 拍照 / 上传物品图 · AI 多模态识别尺寸与违禁品
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {!isAiReady(aiConfig) && (
              <button type="button" className="btn btn-sm btn-amber" onClick={onOpenAiSettings}>
                先配置视觉模型 Key
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleVisionUpload(f);
              }}
            />
            <button type="button" className="btn btn-primary btn-sm" onClick={() => fileRef.current?.click()} disabled={visionLoading}>
              {visionLoading ? <Loader2 size={14} /> : <Upload size={14} />}
              {visionLoading ? '多模态视觉识别中…' : '拍照 / 选图识别'}
            </button>
          </div>
        </div>

        <div style={{ fontSize: 12.2, color: '#94a3b8' }}>
          拍一张洗面奶瓶身、防晒喷雾、充电宝背面参数或桌面物品照片，模型自动估算三维尺寸 (cm)、提取 ml/Wh、判定三端安检合规并一键加入 3D 装箱。
        </div>

        {visionError && <div className="alert-box alert-warn" style={{ marginTop: 10 }}>{visionError}</div>}

        {visionResult && (
          <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: visionPreview ? '140px 1fr' : '1fr', gap: 14, background: 'rgba(30,41,59,0.9)', padding: 14, borderRadius: 12, border: '1px solid #38bdf8' }}>
            {visionPreview && (
              <img src={visionPreview} alt="上传预览" style={{ width: 140, height: 140, objectFit: 'cover', borderRadius: 9 }} />
            )}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <strong style={{ fontSize: 16, color: '#fff' }}>{visionResult.name}</strong>
                <button type="button" className="btn btn-amber btn-sm" onClick={addVisionItemToPacker}>
                  <Plus size={14} /> 一键加入 3D 装箱
                </button>
              </div>
              <div className="tabular" style={{ fontSize: 12.2, color: '#93c5fd', margin: '6px 0' }}>
                估算三围：{visionResult.dims.join(' × ')} cm · 估算重量：{visionResult.massKg} kg
                {visionResult.liquidMl ? ` · 液体 ${visionResult.liquidMl}ml` : ''}
                {visionResult.batteryWh ? ` · 电池 ${visionResult.batteryWh}Wh` : ''}
              </div>
              <div style={{ fontSize: 12.2, color: '#e2e8f0', display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div>• <strong>飞机：</strong>{visionResult.flightVerdict}</div>
                <div>• <strong>高铁：</strong>{visionResult.hsrVerdict}</div>
                <div>• <strong>地铁：</strong>{visionResult.metroVerdict}</div>
                <div style={{ color: '#fde68a', marginTop: 3 }}>建议：{visionResult.advice}</div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="two-col" style={{ alignItems: 'start' }}>
        {/* Left: Smart Keyword Check */}
        <div className="card">
          <div className="card-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <ShieldAlert size={16} color="#2563eb" /> 违禁品三端离线速查
            </span>
            <span className="chip chip-blue">民航 / 12306 / 地铁</span>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              value={kw}
              onChange={(e) => setKw(e.target.value)}
              placeholder="输入物品名：充电宝、防晒喷雾、酒、自热火锅…"
              onKeyDown={(e) => { if (e.key === 'Enter') handleLookupKw(); }}
            />
            <button type="button" className="btn btn-primary" onClick={() => handleLookupKw()}>
              <Search size={15} /> 查询
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10, marginBottom: 14 }}>
            {QUICK_KEYWORDS.map((k) => (
              <button key={k} type="button" className="btn btn-sm" onClick={() => handleLookupKw(k)}>
                {k}
              </button>
            ))}
          </div>

          <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 14, background: '#f8fafc' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <strong style={{ fontSize: 15 }}>判定对象：{result.query}</strong>
              {verdictBadge(result.verdict)}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
              <div><strong>飞机（民航）：</strong>{result.flightRule}</div>
              <div><strong>高铁（12306）：</strong>{result.hsrRule}</div>
              <div><strong>城市地铁：</strong>{result.metroRule}</div>
              <div className="alert-box alert-info" style={{ marginTop: 4 }}>
                <strong>处理建议：</strong>{result.suggestion}
                <div style={{ fontSize: 11, color: '#475569', marginTop: 3 }}>依据：{result.basis}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Real Camera + Offline 69 Barcode Scanner */}
        <div className="card">
          <div className="card-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <ScanBarcode size={16} color="#2563eb" /> 69 商品条码扫码与个人库
            </span>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowCam(true)}>
              <Camera size={14} /> 打开摄像头扫码
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input tabular"
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              placeholder="输入 13 位 EAN-13 条码，例如 6923450657812"
            />
            <button type="button" className="btn" onClick={() => handleBarcodeSearch()}>
              检索
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10, marginBottom: 14 }}>
            {OFFLINE_BARCODE_DB.slice(0, 6).map((p) => (
              <button key={p.barcode} type="button" className="btn btn-sm" onClick={() => handleBarcodeSearch(p.barcode)}>
                模拟：{p.name.slice(0, 8)}
              </button>
            ))}
          </div>

          {barcodeHit && (
            <div style={{ border: '1.5px solid #2563eb', borderRadius: 12, padding: 14, background: '#eff6ff' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 11.5, color: '#2563eb', fontWeight: 700 }} className="tabular">
                    EAN-13：{barcodeHit.barcode} {barcodeHit.isUserSaved ? '· 个人记忆库' : '· 离线标品库'}（共 {OFFLINE_BARCODE_DB.length + userDb.length} 款）
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 800, margin: '3px 0 6px' }}>{barcodeHit.name}</div>
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => handleAddProduct(barcodeHit)}>
                  <Plus size={14} /> 加入装箱
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 12.2, color: '#334155' }}>
                <div>包装三围：<strong>{barcodeHit.dims.join(' × ')} cm</strong></div>
                <div>参考重量：<strong>{barcodeHit.massKg} kg</strong></div>
                {barcodeHit.liquidMl && <div>净含量：<strong>{barcodeHit.liquidMl} ml</strong></div>}
                {barcodeHit.batteryWh && <div>额定能量：<strong>{barcodeHit.batteryWh} Wh</strong></div>}
              </div>
              {barcodeHit.note && (
                <div style={{ marginTop: 8, fontSize: 12, color: '#92400e', background: '#fffbeb', padding: '6px 9px', borderRadius: 8 }}>
                  {barcodeHit.note}
                </div>
              )}
            </div>
          )}

          {barcodeNotFound && (
            <div style={{ border: '1px dashed #94a3b8', borderRadius: 12, padding: 14, background: '#f8fafc' }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>未收录此条码：{barcodeInput}（填一次永久记忆）</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 8, marginBottom: 8 }}>
                <input className="input" placeholder="商品名称（如：保湿喷雾）" value={newName} onChange={(e) => setNewName(e.target.value)} />
                <input className="input" type="number" placeholder="液体 ml" value={newMl} onChange={(e) => setNewMl(e.target.value)} />
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveCustomBarcode}>
                保存到个人条码库并识别
              </button>
            </div>
          )}
        </div>
      </div>

      {showCam && (
        <BarcodeCameraModal
          onDetected={(code) => {
            setShowCam(false);
            handleBarcodeSearch(code);
            setToast(`摄像头识别条码成功：${code}`);
            setTimeout(() => setToast(null), 2600);
          }}
          onClose={() => setShowCam(false)}
        />
      )}
    </div>
  );
};
