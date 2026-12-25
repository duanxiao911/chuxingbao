import React from 'react';
import { Placement, Suitcase } from '../core/types';

interface Props {
  suitcase: Suitcase;
  placements: Placement[];
  activeStep: number | null;
  onSelectStep: (step: number) => void;
}

const LAYER_META: Array<{ key: Placement['layer']; title: string; desc: string }> = [
  { key: 'bottom', title: '底层 · 承重与滚轮低质心', desc: '优先放鞋靴、洗漱硬包等重物，拉行更稳' },
  { key: 'middle', title: '中层 · 缓冲与易碎保护', desc: '软衣物围绕相机/玻璃瓶形成自然缓冲' },
  { key: 'top', title: '顶层 · 安检与首晚快取', desc: '笔记本、充电宝、100ml透明袋一键取出' },
];

export const LayerView2D: React.FC<Props> = ({ suitcase, placements, activeStep, onSelectStep }) => {
  const [L, W] = suitcase.dims;
  const aspectPct = Math.max(46, Math.min(82, (W / L) * 100));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748b', flexWrap: 'wrap', gap: 8 }}>
        <span>右侧蓝边为 <strong style={{ color: '#2563eb' }}>滚轮端（立起拖行底部）</strong>，点击色块可联动高亮 3D 位置</span>
        {suitcase.compartmentMode === 'dual' && <span>虚线表示国内主流对开双仓中轴（左/右仓参考）</span>}
      </div>

      {LAYER_META.map((meta) => {
        const layerItems = placements.filter((p) => p.layer === meta.key);
        return (
          <div className="layer-card" key={meta.key}>
            <div className="layer-header">
              <span>{meta.title}（{layerItems.length} 件）</span>
              <span style={{ fontWeight: 400, color: '#64748b', fontSize: 11.5 }}>{meta.desc}</span>
            </div>

            <div className="layer-canvas" style={{ paddingTop: `${aspectPct * 0.56}%` }}>
              <div className="layer-wheel-bar" title="滚轮端" />
              {suitcase.compartmentMode === 'dual' && <div className="layer-divider" />}

              {layerItems.length === 0 ? (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 12,
                    color: '#94a3b8',
                  }}
                >
                  该层当前无物品（已留作余量空间）
                </div>
              ) : (
                layerItems.map((p) => {
                  const left = (p.position[0] / L) * 100;
                  const width = (p.size[0] / L) * 100;
                  const top = (p.position[1] / W) * 100;
                  const height = (p.size[1] / W) * 100;
                  const isActive = activeStep === p.step;
                  const isHidden = activeStep !== null && p.step > activeStep;

                  return (
                    <button
                      type="button"
                      key={p.itemId}
                      className={`layer-item ${isActive ? 'active' : ''}`}
                      onClick={() => onSelectStep(p.step)}
                      style={{
                        left: `${left}%`,
                        width: `${width}%`,
                        top: `${top}%`,
                        height: `${height}%`,
                        backgroundColor: isActive ? '#f59e0b' : p.color,
                        opacity: isHidden ? 0.18 : 0.94,
                      }}
                      title={`#${p.step} ${p.name}（${p.size[0]}×${p.size[1]}×${p.size[2]}cm，${p.massKg.toFixed(2)}kg）`}
                    >
                      <span style={{ lineHeight: 1.15 }}>
                        #{p.step} {p.name.length > 9 ? `${p.name.slice(0, 8)}…` : p.name}
                      </span>
                      <span style={{ fontSize: 10, opacity: 0.9, fontWeight: 500 }}>
                        {p.size[0].toFixed(0)}×{p.size[1].toFixed(0)}cm
                        {p.fragile ? ' · 易碎' : p.orientationLock === 'this_side_up' ? ' · 竖放' : ''}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
