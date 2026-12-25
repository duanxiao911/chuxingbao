import React, { useState } from 'react';
import { X, Sparkles, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { AI_PROVIDER_PRESETS, AiConfig, testAiConnection } from '../core/aiClient';

interface Props {
  config: AiConfig;
  onSave: (cfg: AiConfig) => void;
  onClose: () => void;
}

export const AiSettingsModal: React.FC<Props> = ({ config, onSave, onClose }) => {
  const [draft, setDraft] = useState<AiConfig>(config);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const selectProvider = (provider: AiConfig['provider']) => {
    const p = AI_PROVIDER_PRESETS[provider];
    setDraft({
      ...draft,
      provider,
      baseUrl: p.baseUrl,
      chatModel: p.chatModel,
      visionModel: p.visionModel,
    });
    setStatus(null);
  };

  const handleTest = async () => {
    if (!draft.apiKey.trim()) {
      setStatus({ ok: false, msg: '请先输入你的 API Key' });
      return;
    }
    setTesting(true);
    setStatus(null);
    try {
      const reply = await testAiConnection(draft);
      setStatus({ ok: true, msg: `模型响应正常：${reply}` });
    } catch (err) {
      setStatus({ ok: false, msg: err instanceof Error ? err.message : '连接失败，请检查 Key 或跨域代理' });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    onSave(draft);
    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(4px)',
        display: 'grid',
        placeItems: 'center',
        zIndex: 100,
        padding: 16,
      }}
    >
      <div className="card" style={{ width: '100%', maxWidth: 540, boxShadow: '0 24px 60px rgba(0,0,0,0.35)' }}>
        <div className="card-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={17} color="#2563eb" /> 接入你的多模态大模型（OpenAI 兼容协议）
          </span>
          <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: 5 }}>
            <X size={15} />
          </button>
        </div>

        <p style={{ margin: '0 0 12px', fontSize: 12.2, color: '#64748b' }}>
          API Key 仅保存在你的本机浏览器 <code>localStorage</code>，直接请求你选择的模型服务商。未填 Key 时自动保持零付费离线模式。
        </p>

        <label className="field-label">快捷选择服务商</label>
        <select
          className="select"
          value={draft.provider}
          onChange={(e) => selectProvider(e.target.value as AiConfig['provider'])}
          style={{ marginBottom: 6 }}
        >
          {(Object.keys(AI_PROVIDER_PRESETS) as AiConfig['provider'][]).map((k) => (
            <option key={k} value={k}>
              {AI_PROVIDER_PRESETS[k].label}
            </option>
          ))}
        </select>
        <div style={{ fontSize: 11.5, color: '#2563eb', marginBottom: 12 }}>{AI_PROVIDER_PRESETS[draft.provider].tip}</div>

        <label className="field-label">Base URL</label>
        <input
          className="input"
          value={draft.baseUrl}
          onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
          style={{ marginBottom: 10 }}
        />

        <label className="field-label">API Key</label>
        <input
          className="input"
          type="password"
          placeholder="粘贴你的 API Key（例如 sk-… 或智谱 Key）"
          value={draft.apiKey}
          onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
          style={{ marginBottom: 10 }}
        />

        <div className="two-col" style={{ gap: 10, marginBottom: 12 }}>
          <div>
            <label className="field-label">对话/定制规划模型</label>
            <input
              className="input"
              value={draft.chatModel}
              onChange={(e) => setDraft({ ...draft, chatModel: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">拍照视觉识别模型（VL）</label>
            <input
              className="input"
              value={draft.visionModel}
              onChange={(e) => setDraft({ ...draft, visionModel: e.target.value })}
            />
          </div>
        </div>

        {status && (
          <div className={`alert-box ${status.ok ? 'alert-ok' : 'alert-error'}`} style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            {status.ok ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
            <span>{status.msg}</span>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={handleTest} disabled={testing}>
            {testing ? <Loader2 size={14} /> : null} 测试连通性
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn"
              onClick={() => {
                onSave({ ...draft, apiKey: '' });
                onClose();
              }}
            >
              清空 Key（离线模式）
            </button>
            <button type="button" className="btn btn-primary" onClick={handleSave}>
              保存并启用真 AI
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
