import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, AlertTriangle, ArrowRight, Camera, Plane, TrainFront, RefreshCw, CheckCircle2, Loader2 } from 'lucide-react';
import { ParsedTicket, SAMPLE_TICKETS, buildLiveTimeline, parseTicketText } from '../core/ticket';
import { TransportMode } from '../core/types';
import { AiConfig, aiExtractTicketFromImage, fileToDataUrl, isAiReady } from '../core/aiClient';

interface Props {
  aiConfig: AiConfig;
  onOpenAiSettings: () => void;
  onApplyRuleToPacker: (suitcaseId: string, mode: TransportMode) => void;
}

export const TicketLiveTab: React.FC<Props> = ({ aiConfig, onOpenAiSettings, onApplyRuleToPacker }) => {
  const [rawText, setRawText] = useState(SAMPLE_TICKETS[0].text);
  const [ticket, setTicket] = useState<ParsedTicket>(() => parseTicketText(SAMPLE_TICKETS[0].text, true));
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [toast, setToast] = useState<string | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const live = useMemo(() => buildLiveTimeline(ticket, nowMs), [ticket, nowMs]);

  const handleParse = (txt?: string) => {
    const src = txt ?? rawText;
    setRawText(src);
    setTicket(parseTicketText(src, false));
  };

  const handleUploadTicketPhoto = async (file: File) => {
    if (!isAiReady(aiConfig)) {
      onOpenAiSettings();
      return;
    }
    setOcrLoading(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      const extracted = await aiExtractTicketFromImage(dataUrl, aiConfig);
      setRawText(extracted);
      setTicket(parseTicketText(extracted, false));
      setToast('多模态 AI 已完成票根 OCR 提取并启动实时进程（身份证号已自动过滤）');
      setTimeout(() => setToast(null), 3200);
    } catch (err) {
      setToast(err instanceof Error ? err.message : '票根拍照识别失败');
      setTimeout(() => setToast(null), 3500);
    } finally {
      setOcrLoading(false);
    }
  };

  const simulateDelay = (min: number) => {
    setTicket((prev) => ({ ...prev, delayMin: min }));
    setToast(min > 0 ? `已模拟延误 +${min} 分钟，全部时间节点与倒计时已自动重算` : '已恢复准点状态');
    setTimeout(() => setToast(null), 2600);
  };

  const simulateGateChange = () => {
    const nextGate = ticket.kind === 'flight' ? (ticket.updatedGate === 'C21' ? 'B42' : 'C21') : ticket.updatedGate === '16B' ? '12A' : '16B';
    setTicket((prev) => ({ ...prev, updatedGate: nextGate }));
    setToast(`已模拟${ticket.kind === 'flight' ? '登机口' : '检票口'}变更：${ticket.terminalOrGate} → ${nextGate}`);
    setTimeout(() => setToast(null), 2600);
  };

  return (
    <div>
      <h1 className="section-heading">票根 OCR 与行程实时进程看板</h1>
      <p className="section-sub">
        拍照上传登机牌/12306 截图（真 AI 视觉 OCR）或粘贴短信，自动驱动实时倒计时并联动廉航/高铁 3D 装箱规则。
      </p>

      {toast && (
        <div className="alert-box alert-info" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
          <CheckCircle2 size={16} /> {toast}
        </div>
      )}

      <div className="two-col" style={{ alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card">
            <div className="card-title">
              <span>1. 导入票根（拍照 OCR / 粘贴短信）</span>
              <span className="chip chip-blue">隐私保护：过滤证件号</span>
            </div>
            <textarea
              className="textarea"
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="粘贴航司出票短信或 12306 通知文本…"
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadTicketPhoto(f);
              }}
            />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              <button type="button" className="btn btn-primary" onClick={() => handleParse()}>
                解析并启动实时进程
              </button>
              <button type="button" className="btn btn-amber" onClick={() => fileRef.current?.click()} disabled={ocrLoading}>
                {ocrLoading ? <Loader2 size={14} /> : <Camera size={14} />}
                {ocrLoading ? '视觉 OCR 解析中…' : '拍照 / 上传票根截图'}
              </button>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
              {SAMPLE_TICKETS.map((s) => (
                <button key={s.label} type="button" className="btn btn-sm" onClick={() => handleParse(s.text)}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-title">
              <span>2. 路演异常模拟（验证动态重算）</span>
              <span className="chip chip-amber">动态调度演示</span>
            </div>
            <div style={{ fontSize: 12.2, color: '#64748b', marginBottom: 10 }}>
              模拟航司/铁路动态变更，观察右侧时间轴自动重排。（商业化 v1 对接官方航班动态 Webhook 即成实时推送）
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-sm" onClick={() => simulateDelay(0)}>
                <RefreshCw size={13} /> 恢复准点
              </button>
              <button type="button" className="btn btn-amber btn-sm" onClick={() => simulateDelay(45)}>
                <AlertTriangle size={13} /> 模拟延误 +45min
              </button>
              <button type="button" className="btn btn-sm" onClick={simulateGateChange}>
                变更{ticket.kind === 'flight' ? '登机口' : '检票口'}
              </button>
            </div>
          </div>

          <div className="card-dark">
            <div style={{ fontSize: 14.5, fontWeight: 700, marginBottom: 6 }}>自动联动 3D 装箱规则</div>
            <div style={{ fontSize: 12.2, color: '#cbd5e1', marginBottom: 12 }}>
              已识别为 <strong style={{ color: '#fde68a' }}>{ticket.carrier} {ticket.code}</strong>
              {ticket.isBudgetAirline ? '（检测到低成本航空，自动切换至 5kg 严苛登机箱规则）' : ticket.kind === 'hsr' ? '（自动切换至高铁 12306 规则）' : '（自动切换至国内民航全服务规则）'}
            </div>
            <button
              type="button"
              className="btn btn-amber"
              style={{ width: '100%' }}
              onClick={() => onApplyRuleToPacker(live.recommendedSuitcaseId, live.recommendedMode)}
            >
              按此票根规则打开 3D 装箱 <ArrowRight size={15} />
            </button>
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 12 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                {ticket.kind === 'flight' ? <Plane size={18} color="#2563eb" /> : <TrainFront size={18} color="#2563eb" />}
                <strong style={{ fontSize: 19 }} className="tabular">{ticket.code}</strong>
                <span className="chip chip-blue">{ticket.carrier}</span>
                {ticket.delayMin > 0 && <span className="chip chip-red">延误 +{ticket.delayMin}m</span>}
              </div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>
                {ticket.origin} → {ticket.destination}
              </div>
              <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 3 }}>
                {ticket.kind === 'flight' ? '登机口' : '检票口'}：
                <strong style={{ color: ticket.updatedGate ? '#dc2626' : '#0f172a' }}>
                  {ticket.updatedGate ? `${ticket.terminalOrGate} → ${ticket.updatedGate}（已变更）` : ticket.terminalOrGate}
                </strong>
                {'  ·  '}座位：<strong>{ticket.seat}</strong>
              </div>
            </div>
            <span className="chip chip-amber tabular">
              <Clock size={12} /> {live.progressPct}% 进度
            </span>
          </div>

          <div className="alert-box alert-info" style={{ marginBottom: 12, fontWeight: 600 }}>
            {live.headline}
          </div>

          <div className="progress-track" style={{ marginBottom: 16 }}>
            <div className="progress-fill" style={{ width: `${live.progressPct}%` }} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {live.nodes.map((node) => {
              const isCur = node.status === 'current';
              const isDone = node.status === 'done';
              return (
                <div
                  key={node.key}
                  style={{
                    border: `1.5px solid ${isCur ? '#f59e0b' : isDone ? '#86efac' : '#e2e8f0'}`,
                    background: isCur ? '#fffbeb' : isDone ? '#f0fdf4' : '#f8fafc',
                    borderRadius: 11,
                    padding: '10px 12px',
                    display: 'flex',
                    gap: 12,
                    alignItems: 'flex-start',
                  }}
                >
                  <div className="tabular" style={{ minWidth: 52, fontWeight: 800, fontSize: 14, color: isCur ? '#b45309' : isDone ? '#059669' : '#475569' }}>
                    {node.timeText}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontSize: 13.5 }}>{node.label}</strong>
                      {isCur && <span className="chip chip-amber">当前节点</span>}
                      {isDone && <span className="chip chip-green">已完成</span>}
                    </div>
                    <div style={{ fontSize: 12.2, color: '#475569', marginTop: 2 }}>{node.action}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
