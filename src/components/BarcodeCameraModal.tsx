import React, { useEffect, useRef, useState } from 'react';
import { Camera, X, AlertTriangle } from 'lucide-react';

interface Props {
  onDetected: (barcode: string) => void;
  onClose: () => void;
}

export const BarcodeCameraModal: React.FC<Props> = ({ onDetected, onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState('正在打开摄像头，请将商品 69 条形码对准取景框…');

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;

    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setError('当前浏览器不支持摄像头接口（请在 localhost 或 HTTPS 下使用 Chrome / Edge）');
          return;
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (stopped) return;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const BD = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (el: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
        if (!BD) {
          setHint('摄像头已开启；当前浏览器内核未启用原生 BarcodeDetector，可直接手动输入或改用“拍照视觉识别”');
          return;
        }
        const detector = new BD({ formats: ['ean_13', 'ean_8', 'upc_a', 'code_128'] });
        setHint('实时扫描中… 请将商品条码靠近镜头 15–25cm');

        const loop = async () => {
          if (stopped) return;
          try {
            if (videoRef.current && videoRef.current.readyState >= 2) {
              const codes = await detector.detect(videoRef.current);
              if (codes.length > 0 && codes[0].rawValue) {
                onDetected(codes[0].rawValue);
                return;
              }
            }
          } catch {
            // ignore transient frame errors
          }
          raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
      } catch (err) {
        setError(err instanceof Error ? `无法打开摄像头：${err.message}` : '摄像头权限被拒绝');
      }
    };

    start();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onDetected]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.78)',
        display: 'grid',
        placeItems: 'center',
        zIndex: 100,
        padding: 16,
      }}
    >
      <div className="card" style={{ width: '100%', maxWidth: 460 }}>
        <div className="card-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Camera size={16} color="#2563eb" /> 实时摄像头扫 69 条码
          </span>
          <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: 5 }}>
            <X size={15} />
          </button>
        </div>

        {error ? (
          <div className="alert-box alert-error" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={16} /> {error}
          </div>
        ) : (
          <div>
            <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#0f172a', aspectRatio: '4/3' }}>
              <video ref={videoRef} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              <div
                style={{
                  position: 'absolute',
                  left: '12%',
                  right: '12%',
                  top: '50%',
                  height: 2,
                  background: '#ef4444',
                  boxShadow: '0 0 8px #ef4444',
                }}
              />
            </div>
            <div style={{ marginTop: 10, fontSize: 12.5, color: '#475569', textAlign: 'center' }}>{hint}</div>
          </div>
        )}
      </div>
    </div>
  );
};
