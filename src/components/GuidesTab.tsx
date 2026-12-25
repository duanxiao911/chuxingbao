import React, { useEffect, useState } from 'react';
import { Check, Plane, TrainFront, TrainTrack, AlertTriangle } from 'lucide-react';
import { TRANSPORT_GUIDES } from '../core/guides';

const STORAGE_KEY = 'chuxingbao_guides_done_v1';

export const GuidesTab: React.FC = () => {
  const [guideId, setGuideId] = useState<'flight' | 'hsr' | 'metro'>('flight');
  const [doneMap, setDoneMap] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(doneMap));
    } catch {
      // ignore
    }
  }, [doneMap]);

  const guide = TRANSPORT_GUIDES.find((g) => g.id === guideId)!;
  const doneCount = guide.steps.filter((s) => doneMap[`${guide.id}-${s.step}`]).length;
  const pct = Math.round((doneCount / guide.steps.length) * 100);

  const toggle = (key: string) => {
    setDoneMap((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const resetCurrent = () => {
    setDoneMap((prev) => {
      const next = { ...prev };
      for (const s of guide.steps) delete next[`${guide.id}-${s.step}`];
      return next;
    });
  };

  return (
    <div>
      <h1 className="section-heading">首次出行通关指引（值机 · 高铁 · 地铁）</h1>
      <p className="section-sub">
        专为第一次独自出门的大学生、银发旅客设计：可勾选进度条 + 时间节点提醒 + 高频踩坑预警。
      </p>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        {TRANSPORT_GUIDES.map((g) => (
          <button
            key={g.id}
            type="button"
            className={`btn ${guideId === g.id ? 'btn-primary' : ''}`}
            onClick={() => setGuideId(g.id)}
          >
            {g.id === 'flight' ? <Plane size={15} /> : g.id === 'hsr' ? <TrainFront size={15} /> : <TrainTrack size={15} />}
            {g.name}
          </button>
        ))}
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 16.5, fontWeight: 700 }}>{guide.name}</div>
            <div style={{ fontSize: 12.5, color: '#64748b' }}>{guide.arriveAdvice}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="chip chip-blue tabular">已完成 {doneCount} / {guide.steps.length}（{pct}%）</span>
            <button type="button" className="btn btn-sm" onClick={resetCurrent}>重置本项</button>
          </div>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {guide.steps.map((s) => {
          const key = `${guide.id}-${s.step}`;
          const done = Boolean(doneMap[key]);
          return (
            <div
              key={key}
              className={`guide-step ${done ? 'done' : ''}`}
              onClick={() => toggle(key)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') toggle(key);
              }}
            >
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: '50%',
                  background: done ? '#059669' : '#eff6ff',
                  border: `2px solid ${done ? '#059669' : '#2563eb'}`,
                  color: done ? '#fff' : '#2563eb',
                  display: 'grid',
                  placeItems: 'center',
                  fontWeight: 800,
                  fontSize: 13,
                  flexShrink: 0,
                  marginTop: 2,
                }}
              >
                {done ? <Check size={16} /> : s.step}
              </div>

              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                  <span className="chip chip-blue">{s.timeTag}</span>
                  <strong style={{ fontSize: 15, textDecoration: done ? 'line-through' : 'none', color: done ? '#065f46' : '#0f172a' }}>
                    {s.title}
                  </strong>
                </div>
                <p style={{ margin: '0 0 8px', fontSize: 13, color: '#334155', lineHeight: 1.5 }}>{s.detail}</p>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 12,
                    color: '#92400e',
                    background: '#fffbeb',
                    border: '1px solid #fde68a',
                    borderRadius: 8,
                    padding: '4px 9px',
                  }}
                >
                  <AlertTriangle size={13} color="#d97706" />
                  {s.pitfall}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
