import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Circle, RectangleHorizontal, RotateCw, Square, ZoomIn, ZoomOut } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Field';

export type CropShape = 'circle' | 'square' | 'rectangle';

const STAGE_SIZE = 276;

const SHAPE_DIMS: Record<CropShape, { w: number; h: number; outW: number; outH: number; radiusClass: string }> = {
  circle: { w: 236, h: 236, outW: 512, outH: 512, radiusClass: 'rounded-full' },
  square: { w: 236, h: 236, outW: 512, outH: 512, radiusClass: 'rounded-2xl' },
  rectangle: { w: 260, h: 112, outW: 780, outH: 336, radiusClass: 'rounded-xl' },
};

interface Props {
  file: File | null;
  onCancel: () => void;
  onSave: (croppedFile: File) => Promise<void>;
  /** Allow switching between Circle, Square, and Rectangle (used for Admin office logo). */
  allowShapes?: boolean;
  defaultShape?: CropShape;
  title?: string;
  /** Keep transparent background (PNG/WebP) for logos; JPEG for profile photos. */
  transparent?: boolean;
}

export const AvatarCropModal: React.FC<Props> = ({
  file,
  onCancel,
  onSave,
  allowShapes = false,
  defaultShape = 'circle',
  title = 'Adjust profile photo',
  transparent = false,
}) => {
  const [shape, setShape] = useState<CropShape>(defaultShape);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);

  const imgRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  useEffect(() => {
    if (!file) {
      setImgUrl(null);
      setNatural(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setImgUrl(url);
    setShape(defaultShape);
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    return () => URL.revokeObjectURL(url);
  }, [file, defaultShape]);

  const dims = SHAPE_DIMS[shape];

  const rotatedDims = useCallback(
    (nat: { w: number; h: number }, rot: number) =>
      rot % 180 === 0 ? { w: nat.w, h: nat.h } : { w: nat.h, h: nat.w },
    []
  );

  // Base scale: fit inside crop box so both dimensions cover the crop area at zoom = 1
  const computeBaseScale = useCallback(
    (nat: { w: number; h: number }, rot: number, s: CropShape) => {
      const d = rotatedDims(nat, rot);
      const box = SHAPE_DIMS[s];
      return Math.max(box.w / d.w, box.h / d.h);
    },
    [rotatedDims]
  );

  const baseScale = natural ? computeBaseScale(natural, rotation, shape) : 1;

  const clampOffset = useCallback(
    (x: number, y: number, nextZoom = zoom, nextRot = rotation, nextShape = shape) => {
      if (!natural) return { x, y };
      const d = rotatedDims(natural, nextRot);
      const box = SHAPE_DIMS[nextShape];
      const scale = computeBaseScale(natural, nextRot, nextShape) * nextZoom;
      const maxX = Math.max(0, (d.w * scale - box.w) / 2);
      const maxY = Math.max(0, (d.h * scale - box.h) / 2);
      return {
        x: Math.max(-maxX, Math.min(maxX, x)),
        y: Math.max(-maxY, Math.min(maxY, y)),
      };
    },
    [natural, zoom, rotation, shape, rotatedDims, computeBaseScale]
  );

  const changeShape = (nextShape: CropShape) => {
    setShape(nextShape);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const updateZoom = (next: number) => {
    const clampedZoom = Math.max(1, Math.min(3, next));
    setZoom(clampedZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, clampedZoom, rotation, shape));
  };

  const rotate = () => {
    const nextRot = (rotation + 90) % 360;
    setRotation(nextRot);
    setOffset((prev) => clampOffset(prev.x, prev.y, zoom, nextRot, shape));
  };

  const reset = () => {
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy));
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current.active) {
      dragRef.current.active = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
    }
  };

  const handleSave = async () => {
    const img = imgRef.current;
    if (!img || !natural || !file) return;
    setSaving(true);
    try {
      const { w: boxW, outW, outH } = dims;
      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas not supported');

      if (!transparent) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, outW, outH);
      }

      // If transparent PNG/WebP and circle shape is chosen, clip to a crisp circle
      if (transparent && shape === 'circle') {
        ctx.beginPath();
        ctx.arc(outW / 2, outH / 2, outW / 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
      }

      const ratio = outW / boxW;
      const totalScale = baseScale * zoom * ratio;

      ctx.save();
      ctx.translate(outW / 2 + offset.x * ratio, outH / 2 + offset.y * ratio);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(totalScale, totalScale);
      ctx.drawImage(img, -natural.w / 2, -natural.h / 2, natural.w, natural.h);
      ctx.restore();

      const mime = transparent ? 'image/webp' : 'image/jpeg';
      const ext = transparent ? 'webp' : 'jpg';
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, 0.92));
      if (!blob) throw new Error('Could not process image');

      const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
      const cropped = new File([blob], `${baseName}.${ext}`, { type: mime });
      await onSave(cropped);
    } finally {
      setSaving(false);
    }
  };

  const displayScale = baseScale * zoom;

  return (
    <Modal
      open={!!file}
      onClose={onCancel}
      title={title}
      description={`Drag to reposition and zoom to fit inside the ${shape}.`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving || !natural}>
            {saving ? 'Saving…' : 'Save photo'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-4">
        {allowShapes && (
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-subtle border border-line" role="radiogroup" aria-label="Crop shape">
            {(
              [
                { id: 'circle', label: 'Circle', Icon: Circle },
                { id: 'square', label: 'Square', Icon: Square },
                { id: 'rectangle', label: 'Rectangle', Icon: RectangleHorizontal },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = shape === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => changeShape(id)}
                  className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-medium transition-colors ${
                    active ? 'bg-surface text-fg shadow-xs border border-line' : 'text-fg-muted hover:text-fg'
                  }`}
                >
                  <Icon size={13} />
                  {label}
                </button>
              );
            })}
          </div>
        )}

        {/* Crop viewport */}
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={(e) => {
            e.preventDefault();
            updateZoom(zoom - e.deltaY * 0.0015);
          }}
          style={{ width: STAGE_SIZE, height: STAGE_SIZE }}
          className={`relative overflow-hidden rounded-xl select-none touch-none cursor-grab active:cursor-grabbing flex items-center justify-center ${
            transparent ? 'bg-neutral-900' : 'bg-neutral-950'
          }`}
          role="application"
          aria-label="Photo crop area. Drag to reposition."
        >
          {imgUrl && (
            <img
              ref={imgRef}
              src={imgUrl}
              alt="Crop preview"
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                setNatural({ w: el.naturalWidth, h: el.naturalHeight });
              }}
              style={{
                width: natural ? natural.w : 'auto',
                height: natural ? natural.h : 'auto',
                maxWidth: 'none',
                maxHeight: 'none',
                transform: `translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg) scale(${displayScale})`,
                transformOrigin: 'center center',
              }}
              className="pointer-events-none select-none"
            />
          )}

          {/* Spotlight mask */}
          <div
            aria-hidden="true"
            style={{
              width: dims.w,
              height: dims.h,
              boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.58)',
            }}
            className={`pointer-events-none absolute border-2 border-white/85 transition-[width,height,border-radius] duration-150 ${dims.radiusClass}`}
          />
        </div>

        {/* Zoom & Rotate controls */}
        <div className="w-full max-w-[276px] space-y-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => updateZoom(zoom - 0.15)}
              disabled={zoom <= 1}
              className="w-8 h-8 flex items-center justify-center rounded-md text-fg-muted hover:bg-hover hover:text-fg disabled:opacity-40"
              aria-label="Zoom out"
            >
              <ZoomOut size={16} />
            </button>
            <input
              type="range"
              aria-label="Zoom"
              min={1}
              max={3}
              step={0.02}
              value={zoom}
              onChange={(e) => updateZoom(Number(e.target.value))}
              className="flex-1 accent-[var(--accent)] cursor-pointer"
            />
            <button
              type="button"
              onClick={() => updateZoom(zoom + 0.15)}
              disabled={zoom >= 3}
              className="w-8 h-8 flex items-center justify-center rounded-md text-fg-muted hover:bg-hover hover:text-fg disabled:opacity-40"
              aria-label="Zoom in"
            >
              <ZoomIn size={16} />
            </button>
          </div>

          <div className="flex items-center justify-between text-xs text-fg-muted">
            <button
              type="button"
              onClick={rotate}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-line bg-surface hover:bg-hover text-fg"
            >
              <RotateCw size={13} /> Rotate 90°
            </button>
            <button
              type="button"
              onClick={reset}
              className="h-8 px-2.5 rounded-md text-fg-muted hover:bg-hover hover:text-fg"
            >
              Reset
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
