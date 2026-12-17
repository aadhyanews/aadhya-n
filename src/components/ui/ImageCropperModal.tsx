import React, { useEffect, useRef, useState } from 'react';
import { BTN_PRIMARY, BTN_SECONDARY, Modal } from './Primitives';

interface AspectPreset {
  label: string;
  ratio: number;
  width: number;
  height: number;
}

const PRESETS: AspectPreset[] = [
  { label: '16:9 News Cover', ratio: 16 / 9, width: 1280, height: 720 },
  { label: '4:3 Editorial', ratio: 4 / 3, width: 1080, height: 810 },
  { label: '1:1 Square', ratio: 1, width: 1080, height: 1080 },
];

export function ImageCropperModal({
  open,
  file,
  onClose,
  onCropped,
  defaultPresetIndex = 0,
  title = 'Crop News Image',
  subtitle = 'Adjust framing and aspect ratio before uploading.',
}: {
  open: boolean;
  file: File | null;
  onClose: () => void;
  onCropped: (dataUrl: string, filename: string) => void;
  defaultPresetIndex?: number;
  title?: string;
  subtitle?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [presetIdx, setPresetIdx] = useState(defaultPresetIndex);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [loaded, setLoaded] = useState(false);

  const preset = PRESETS[presetIdx] || PRESETS[0];

  useEffect(() => {
    if (!open || !file) {
      setLoaded(false);
      return;
    }
    setPresetIdx(defaultPresetIndex);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        imgRef.current = img;
        setZoom(1);
        setOffsetX(0);
        setOffsetY(0);
        setLoaded(true);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }, [open, file, defaultPresetIndex]);

  useEffect(() => {
    if (!loaded || !canvasRef.current || !imgRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = imgRef.current;
    const previewW = 520;
    const previewH = Math.round(previewW / preset.ratio);
    canvas.width = previewW;
    canvas.height = previewH;

    ctx.fillStyle = '#111315';
    ctx.fillRect(0, 0, previewW, previewH);

    const baseScale = Math.max(previewW / img.width, previewH / img.height);
    const drawW = img.width * baseScale * zoom;
    const drawH = img.height * baseScale * zoom;
    const x = (previewW - drawW) / 2 + (offsetX / 100) * (drawW - previewW) * 0.5;
    const y = (previewH - drawH) / 2 + (offsetY / 100) * (drawH - previewH) * 0.5;

    ctx.drawImage(img, x, y, drawW, drawH);

    // Subtle rule-of-thirds crop guide
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo((previewW / 3) * i, 0);
      ctx.lineTo((previewW / 3) * i, previewH);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, (previewH / 3) * i);
      ctx.lineTo(previewW, (previewH / 3) * i);
      ctx.stroke();
    }
  }, [loaded, preset, zoom, offsetX, offsetY]);

  const handleApply = () => {
    if (!imgRef.current || !file) return;
    const img = imgRef.current;
    const out = document.createElement('canvas');
    out.width = preset.width;
    out.height = preset.height;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#111315';
    ctx.fillRect(0, 0, out.width, out.height);

    const baseScale = Math.max(out.width / img.width, out.height / img.height);
    const drawW = img.width * baseScale * zoom;
    const drawH = img.height * baseScale * zoom;
    const x = (out.width - drawW) / 2 + (offsetX / 100) * (drawW - out.width) * 0.5;
    const y = (out.height - drawH) / 2 + (offsetY / 100) * (drawH - out.height) * 0.5;

    ctx.drawImage(img, x, y, drawW, drawH);
    const dataUrl = out.toDataURL('image/jpeg', 0.88);
    const cleanName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
    onCropped(dataUrl, cleanName);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      maxWidth="max-w-2xl"
      footer={
        <>
          <button type="button" onClick={onClose} className={BTN_SECONDARY}>
            Cancel
          </button>
          <button type="button" onClick={handleApply} disabled={!loaded} className={BTN_PRIMARY}>
            Apply Crop & Upload
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-md w-fit">
          {PRESETS.map((p, idx) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setPresetIdx(idx)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                idx === presetIdx
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex justify-center bg-neutral-950 rounded-md overflow-hidden p-2">
          <canvas ref={canvasRef} className="max-w-full max-h-[340px] h-auto rounded-sm" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="space-y-1 text-xs font-medium text-neutral-700">
            <span className="flex justify-between">
              <span>Zoom</span>
              <span className="font-mono tabular-nums">{zoom.toFixed(2)}x</span>
            </span>
            <input
              type="range"
              min={1}
              max={2.6}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-full accent-[#C4161C]"
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-neutral-700">
            <span className="flex justify-between">
              <span>Horizontal</span>
              <span className="font-mono tabular-nums">{offsetX}%</span>
            </span>
            <input
              type="range"
              min={-100}
              max={100}
              step={2}
              value={offsetX}
              onChange={(e) => setOffsetX(Number(e.target.value))}
              className="w-full accent-[#C4161C]"
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-neutral-700">
            <span className="flex justify-between">
              <span>Vertical</span>
              <span className="font-mono tabular-nums">{offsetY}%</span>
            </span>
            <input
              type="range"
              min={-100}
              max={100}
              step={2}
              value={offsetY}
              onChange={(e) => setOffsetY(Number(e.target.value))}
              className="w-full accent-[#C4161C]"
            />
          </label>
        </div>
      </div>
    </Modal>
  );
}
