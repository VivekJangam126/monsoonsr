"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { getLut, MAP_COLORS } from "@/lib/colors";
import { N, districtOutline, type World } from "@/lib/simulate";
import type { Theme } from "@/lib/theme";

interface FieldMapProps {
  /** N x N values: mm/day for "rain", 0..1 for "prob". */
  field: Float32Array;
  kind: "rain" | "prob";
  /** Upper end of the colour scale (rain only). */
  max?: number;
  theme: Theme;
  world: World;
  /** Highlighted district, or null. */
  selected?: number | null;
  showDistricts?: boolean;
  showLabels?: boolean;
  /** Draw the 100 km grid of the coarse forecast. */
  blockGrid?: boolean;
  /** Short name for screen readers. */
  label: string;
  /** Longer text summary for screen readers. */
  summary?: string;
  /** Lines shown when a cell is hovered or reached with the arrow keys. */
  tooltip?: (cell: number) => string[];
  /** Cross-fade when this value changes. */
  fadeKey?: string;
  interactive?: boolean;
  /** Shared hover cell (optional, makes linked maps point at the same place). */
  hover?: number | null;
  onHover?: (cell: number | null) => void;
  className?: string;
}

const FADE_MS = 350;

function strokeSegments(ctx: CanvasRenderingContext2D, segments: number[], scale: number) {
  ctx.beginPath();
  for (let k = 0; k < segments.length; k += 4) {
    ctx.moveTo(segments[k] * scale, segments[k + 1] * scale);
    ctx.lineTo(segments[k + 2] * scale, segments[k + 3] * scale);
  }
  ctx.stroke();
}

export function FieldMap({
  field,
  kind,
  max = 1,
  theme,
  world,
  selected = null,
  showDistricts = true,
  showLabels = false,
  blockGrid = false,
  label,
  summary,
  tooltip,
  fadeKey,
  interactive = true,
  hover,
  onHover,
  className = "",
}: FieldMapProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const smallRef = useRef<HTMLCanvasElement | null>(null);
  const snapRef = useRef<HTMLCanvasElement | null>(null);
  const lastFadeKey = useRef<string | undefined>(undefined);
  const fadeStart = useRef(0);
  const [size, setSize] = useState(0);
  const [ownHover, setOwnHover] = useState<number | null>(null);
  const reduceMotion = useReducedMotion();
  const summaryId = useId();

  const hoverCell = hover !== undefined ? hover : ownHover;
  const setHoverCell = (cell: number | null) => {
    if (onHover) onHover(cell);
    else setOwnHover(cell);
  };

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      setSize(Math.round(entries[0].contentRect.width));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || size === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(size * dpr);

    // Keep the previous picture for a cross-fade when the scenario changes.
    if (lastFadeKey.current !== undefined && lastFadeKey.current !== fadeKey && !reduceMotion && canvas.width > 0) {
      const snap = snapRef.current ?? document.createElement("canvas");
      snap.width = canvas.width;
      snap.height = canvas.height;
      snap.getContext("2d")?.drawImage(canvas, 0, 0);
      snapRef.current = snap;
      fadeStart.current = performance.now();
    }
    lastFadeKey.current = fadeKey;

    if (canvas.width !== W) {
      canvas.width = W;
      canvas.height = W;
    }

    const paint = () => {
      const colors = MAP_COLORS[theme];
      const lut = getLut(kind, theme);
      const small = smallRef.current ?? document.createElement("canvas");
      smallRef.current = small;
      small.width = N;
      small.height = N;
      const sctx = small.getContext("2d");
      if (!sctx) return;
      const image = sctx.createImageData(N, N);
      const px = image.data;
      const { elevation, sea, districtOf } = world;
      for (let i = 0; i < N * N; i++) {
        let r: number;
        let g: number;
        let b: number;
        const v = field[i];
        if (kind === "prob" && v < 0.025) {
          [r, g, b] = sea[i] ? colors.sea : colors.land;
        } else {
          const t = kind === "rain" ? v / max : v;
          const k = Math.min(255, Math.max(0, Math.round(t * 255))) * 3;
          r = lut[k];
          g = lut[k + 1];
          b = lut[k + 2];
        }
        // Subtle hill shading: slopes facing the sea (west) are lit.
        const x = i % N;
        const slope = (elevation[i + (x < N - 1 ? 1 : 0)] - elevation[i - (x > 0 ? 1 : 0)]) * 2.4;
        if (slope > 0) {
          const a = Math.min(1, slope) * (theme === "dark" ? 0.05 : 0.18);
          r += (255 - r) * a;
          g += (255 - g) * a;
          b += (255 - b) * a;
        } else if (slope < 0) {
          const a = Math.min(1, -slope) * (theme === "dark" ? 0.12 : 0.06);
          r *= 1 - a;
          g *= 1 - a;
          b *= 1 - a;
        }
        if (selected !== null && districtOf[i] !== selected) {
          r += (colors.dim[0] - r) * 0.4;
          g += (colors.dim[1] - g) * 0.4;
          b += (colors.dim[2] - b) * 0.4;
        }
        px[i * 4] = r;
        px[i * 4 + 1] = g;
        px[i * 4 + 2] = b;
        px[i * 4 + 3] = 255;
      }
      sctx.putImageData(image, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, W, W);

      const scale = W / N;
      ctx.lineCap = "round";
      if (blockGrid) {
        ctx.strokeStyle = `rgba(${colors.ink}, 0.16)`;
        ctx.lineWidth = dpr;
        ctx.beginPath();
        for (let k = 4; k < N; k += 4) {
          ctx.moveTo(k * scale, 0);
          ctx.lineTo(k * scale, W);
          ctx.moveTo(0, k * scale);
          ctx.lineTo(W, k * scale);
        }
        ctx.stroke();
      }
      if (showDistricts) {
        ctx.strokeStyle = `rgba(${colors.halo}, 0.55)`;
        ctx.lineWidth = 2.5 * dpr;
        strokeSegments(ctx, world.districtBorders, scale);
        ctx.strokeStyle = `rgba(${colors.ink}, 0.6)`;
        ctx.lineWidth = dpr;
        strokeSegments(ctx, world.districtBorders, scale);
      }
      ctx.strokeStyle = `rgba(${colors.halo}, 0.7)`;
      ctx.lineWidth = 3.5 * dpr;
      strokeSegments(ctx, world.coastline, scale);
      ctx.strokeStyle = `rgba(${colors.ink}, 0.9)`;
      ctx.lineWidth = 1.75 * dpr;
      strokeSegments(ctx, world.coastline, scale);

      if (selected !== null) {
        const outline = districtOutline(world, selected);
        ctx.strokeStyle = `rgba(${colors.halo}, 0.95)`;
        ctx.lineWidth = 5 * dpr;
        strokeSegments(ctx, outline, scale);
        ctx.strokeStyle = `rgba(${colors.ink}, 1)`;
        ctx.lineWidth = 2.25 * dpr;
        strokeSegments(ctx, outline, scale);
      }

      if (showLabels && size >= 380) {
        ctx.font = `600 ${11 * dpr}px ui-sans-serif, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        for (const d of world.districts) {
          ctx.strokeStyle = `rgba(${colors.halo}, 0.85)`;
          ctx.lineWidth = 3 * dpr;
          ctx.strokeText(d.name, d.cx * scale, d.cy * scale);
          ctx.fillStyle = `rgba(${colors.ink}, ${selected === null || selected === d.id ? 1 : 0.55})`;
          ctx.fillText(d.name, d.cx * scale, d.cy * scale);
        }
      }
    };

    let raf = 0;
    const frame = () => {
      paint();
      const snap = snapRef.current;
      const t = (performance.now() - fadeStart.current) / FADE_MS;
      if (snap && t < 1 && !reduceMotion) {
        ctx.globalAlpha = 1 - t;
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(snap, 0, 0, W, W);
        ctx.globalAlpha = 1;
        raf = requestAnimationFrame(frame);
      }
    };
    frame();
    return () => cancelAnimationFrame(raf);
  }, [field, kind, max, theme, world, selected, showDistricts, showLabels, blockGrid, size, fadeKey, reduceMotion]);

  const cellFromPointer = (event: React.PointerEvent) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * N);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * N);
    if (x < 0 || y < 0 || x >= N || y >= N) return null;
    return y * N + x;
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (event.key === "Escape") {
      setHoverCell(null);
      return;
    }
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    const current = hoverCell ?? (N / 2) * N + N / 2;
    const step = event.shiftKey ? 4 : 1;
    const x = Math.min(N - 1, Math.max(0, (current % N) + move[0] * step));
    const y = Math.min(N - 1, Math.max(0, Math.floor(current / N) + move[1] * step));
    setHoverCell(y * N + x);
  };

  const hx = hoverCell !== null ? hoverCell % N : 0;
  const hy = hoverCell !== null ? Math.floor(hoverCell / N) : 0;
  const lines = interactive && tooltip && hoverCell !== null ? tooltip(hoverCell) : null;
  const tipX = hx < 12 ? "0%" : hx > N - 13 ? "-100%" : "-50%";
  const below = hy < 12;

  return (
    <div ref={wrapRef} className={`relative aspect-square w-full select-none ${className}`}>
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 h-full w-full rounded-md ${interactive ? "cursor-crosshair touch-pan-y" : ""}`}
        role="img"
        aria-label={interactive ? `${label}. Use the arrow keys to read cell values.` : label}
        aria-describedby={summary ? summaryId : undefined}
        aria-hidden={interactive ? undefined : true}
        tabIndex={interactive ? 0 : undefined}
        onPointerMove={interactive ? (e) => setHoverCell(cellFromPointer(e)) : undefined}
        onPointerDown={interactive ? (e) => setHoverCell(cellFromPointer(e)) : undefined}
        onPointerLeave={interactive ? () => setHoverCell(null) : undefined}
        onKeyDown={interactive ? onKeyDown : undefined}
        onBlur={interactive ? () => setHoverCell(null) : undefined}
      />
      {summary ? (
        <p id={summaryId} className="sr-only">
          {summary}
        </p>
      ) : null}
      {interactive && hoverCell !== null ? (
        <div
          aria-hidden
          className="pointer-events-none absolute border-2 border-ink shadow-[0_0_0_1px_var(--surface)]"
          style={{ left: `${(hx / N) * 100}%`, top: `${(hy / N) * 100}%`, width: `${100 / N}%`, height: `${100 / N}%` }}
        />
      ) : null}
      {lines ? (
        <div
          role="status"
          className="pointer-events-none absolute z-10 w-max max-w-[15rem] rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs leading-5 text-ink shadow-lg"
          style={{
            left: `${((hx + 0.5) / N) * 100}%`,
            top: `${((hy + (below ? 1 : 0)) / N) * 100}%`,
            transform: `translate(${tipX}, ${below ? "8px" : "calc(-100% - 8px)"})`,
          }}
        >
          {lines.map((line, k) => (
            <div key={k} className={k === 0 ? "font-semibold tabular" : "text-ink-2 tabular"}>
              {line}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
