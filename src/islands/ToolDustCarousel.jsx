import React, { useEffect, useMemo, useRef, useState } from 'react';
import DustCarousel from '../components/originkit/ui/dust-carousel.tsx';
import { toolGroups, tools } from '../config/tools.js';
import { iconMarkup, icons } from '../config/icons.js';

export const ORDERED_TOOL_IDS = toolGroups.flatMap(group => group.ids);

const GROUP_BY_TOOL = Object.fromEntries(
  toolGroups.flatMap(group => group.ids.map(id => [id, group.label]))
);

const CARD_TEX_W = 1024;
const CARD_TEX_H = 1280;
const CARD_W = 560;
const CARD_H = 620;
const REF_W = 728;
const REF_H = 754;
const DRAG_STEP_PX = 120;

const PALETTES = [
  ['#1641a6', '#2563eb', '#60a5fa'], // merge
  ['#0f5132', '#0f766e', '#2dd4bf'], // split
  ['#1e3a5f', '#2563eb', '#38bdf8'], // organize
  ['#3730a3', '#4f46e5', '#818cf8'], // numbers
  ['#1e293b', '#475569', '#94a3b8'], // watermark
  ['#075985', '#0284c7', '#38bdf8'], // images
  ['#115e59', '#0d9488', '#5eead4'], // export
  ['#1d4ed8', '#3b82f6', '#93c5fd'], // docx
  ['#1e40af', '#2563eb', '#60a5fa'], // word
  ['#9a3412', '#ea580c', '#fb923c'], // compress
  ['#065f46', '#059669', '#34d399'], // scan
  ['#4c1d95', '#7c3aed', '#a78bfa'], // sign
  ['#155e75', '#0891b2', '#22d3ee'], // sanitize
  ['#7f1d1d', '#dc2626', '#f87171'], // redact
];

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadSvgImage(rawSvg) {
  return new Promise(resolve => {
    const styled = rawSvg
      .replace(/stroke="currentColor"/g, 'stroke="#ffffff"')
      .replace(/<svg /, '<svg width="96" height="96" ');
    const blob = new Blob([styled], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

async function renderToolCardDataUrl(tool, index, palette, isDark) {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_TEX_W;
  canvas.height = CARD_TEX_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const [deep, mid, bright] = palette;

  const bgGrad = ctx.createLinearGradient(0, 0, CARD_TEX_W, CARD_TEX_H);
  bgGrad.addColorStop(0, isDark ? '#0a0a0a' : deep);
  bgGrad.addColorStop(0.55, deep);
  bgGrad.addColorStop(1, mid);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CARD_TEX_W, CARD_TEX_H);

  const orb = ctx.createRadialGradient(
    CARD_TEX_W * 0.85,
    CARD_TEX_H * 0.2,
    40,
    CARD_TEX_W * 0.85,
    CARD_TEX_H * 0.2,
    620
  );
  orb.addColorStop(0, `${bright}66`);
  orb.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, CARD_TEX_W, CARD_TEX_H);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  for (let x = 128; x < CARD_TEX_W; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CARD_TEX_H);
    ctx.stroke();
  }
  for (let y = 160; y < CARD_TEX_H; y += 160) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CARD_TEX_W, y);
    ctx.stroke();
  }

  const padX = 96;
  const groupLabel = (GROUP_BY_TOOL[tool.id] || 'TOOLS').toUpperCase();

  ctx.font = '700 32px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
  const pillW = ctx.measureText(groupLabel).width + 58;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  drawRoundedRect(ctx, padX, 152, pillW, 64, 32);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(groupLabel, padX + 29, 185);

  ctx.textAlign = 'right';
  ctx.font = '600 36px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fillText(`${String(index + 1).padStart(2, '0')} / ${ORDERED_TOOL_IDS.length}`, CARD_TEX_W - padX, 185);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, padX, 340, 224, 224, 48);
  ctx.fill();
  ctx.stroke();

  const iconImg = await loadSvgImage(tool.icon);
  if (iconImg) {
    ctx.drawImage(iconImg, padX + 56, 396, 112, 112);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 84px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
  const titleLines = wrapText(ctx, tool.title, CARD_TEX_W - padX * 2).slice(0, 2);
  let y = 735;
  for (const line of titleLines) {
    ctx.fillText(line, padX, y);
    y += 96;
  }

  ctx.font = '400 44px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
  const summaryLines = wrapText(ctx, tool.summary, CARD_TEX_W - padX * 2).slice(0, 2);
  let sy = Math.max(y + 18, 865);
  for (const line of summaryLines) {
    ctx.fillText(line, padX, sy);
    sy += 58;
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, 1020);
  ctx.lineTo(CARD_TEX_W - padX, 1020);
  ctx.stroke();

  ctx.font = '600 32px ui-sans-serif, system-ui, "Segoe UI", sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.fillText('Active in workspace', padX, 1084);
  ctx.textAlign = 'right';
  ctx.fillText('Drag or use arrows →', CARD_TEX_W - padX, 1084);

  return canvas.toDataURL('image/png');
}

function wrapIndex(value) {
  const n = ORDERED_TOOL_IDS.length;
  return ((value % n) + n) % n;
}

function shortestDelta(from, to) {
  const n = ORDERED_TOOL_IDS.length;
  let diff = (to - from) % n;
  if (diff > n / 2) diff -= n;
  if (diff < -n / 2) diff += n;
  return diff;
}

export function ToolDustCarousel({ activeToolId, busy, onSelectTool, onOpenFinder, modKey }) {
  const stageRef = useRef(null);
  // Single source of truth mirroring DustCarousel's internal target (mod 14).
  // All pointer/keyboard events are intercepted in native capture phase before
  // reaching DustCarousel, so its private inertia can never drift out of sync.
  const trackedIdxRef = useRef(0);
  const busyRef = useRef(busy);
  const onSelectRef = useRef(onSelectTool);
  busyRef.current = busy;
  onSelectRef.current = onSelectTool;

  const [cards, setCards] = useState([]);
  const [isDark, setIsDark] = useState(() => document.documentElement.dataset.theme === 'dark');

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.dataset.theme === 'dark');
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.all(
      ORDERED_TOOL_IDS.map((id, i) =>
        renderToolCardDataUrl(tools[id], i, PALETTES[i % PALETTES.length], isDark)
      )
    ).then(urls => {
      if (alive) setCards(urls.filter(Boolean));
    });
    return () => {
      alive = false;
    };
  }, [isDark]);

  const stepBy = delta => {
    if (!delta) return;
    const root = stageRef.current?.querySelector('[data-carousel-root]');
    if (root && typeof root.carouselStep === 'function') {
      root.carouselStep(delta);
    }
    const nextIdx = wrapIndex(trackedIdxRef.current + delta);
    trackedIdxRef.current = nextIdx;
    onSelectRef.current?.(ORDERED_TOOL_IDS[nextIdx]);
  };

  // Sync WebGL carousel whenever tool changes externally (footer, Find a tool, Other tools, hash URL)
  useEffect(() => {
    if (!cards.length) return;
    const targetIdx = ORDERED_TOOL_IDS.indexOf(activeToolId);
    if (targetIdx < 0 || targetIdx === trackedIdxRef.current) return;
    const delta = shortestDelta(trackedIdxRef.current, targetIdx);
    const root = stageRef.current?.querySelector('[data-carousel-root]');
    if (root && typeof root.carouselStep === 'function') {
      root.carouselStep(delta);
      trackedIdxRef.current = targetIdx;
    }
  }, [activeToolId, cards.length]);

  // Intercept pointer & arrow-key events in native capture phase so DustCarousel
  // is driven solely via exact integer carouselStep(delta) calls (zero drift!).
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    let activeDrag = null;

    const onPointerDown = event => {
      if (event.button !== 0) return;
      event.stopPropagation();
      if (busyRef.current) return;
      const root = stage.querySelector('[data-carousel-root]');
      root?.focus({ preventScroll: true });
      stage.setPointerCapture?.(event.pointerId);
      activeDrag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        startedAt: performance.now(),
        lastStep: 0,
        moved: false,
      };
      stage.style.cursor = 'grabbing';
    };

    const onPointerMove = event => {
      if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
      event.stopPropagation();
      if (event.pointerType === 'mouse' && event.buttons === 0) {
        finishPointer(event);
        return;
      }
      activeDrag.lastX = event.clientX;
      activeDrag.lastY = event.clientY;
      const dx = event.clientX - activeDrag.startX;
      const dy = event.clientY - activeDrag.startY;
      if (Math.hypot(dx, dy) >= 6) activeDrag.moved = true;
      if (Math.abs(dx) > Math.abs(dy)) {
        event.preventDefault();
        const currentStep = Math.trunc(-dx / DRAG_STEP_PX);
        const diff = currentStep - activeDrag.lastStep;
        if (diff !== 0) {
          activeDrag.lastStep = currentStep;
          stepBy(diff);
        }
      }
    };

    const finishPointer = event => {
      if (!activeDrag || (event.pointerId !== undefined && event.pointerId !== activeDrag.pointerId)) return;
      event.stopPropagation();
      const drag = activeDrag;
      activeDrag = null;
      stage.style.cursor = 'grab';

      if (busyRef.current || event.type !== 'pointerup') return;
      const elapsed = performance.now() - drag.startedAt;
      if (!drag.moved && elapsed < 500) {
        const rect = stage.getBoundingClientRect();
        const cssK = Math.min(rect.width / REF_W, rect.height / REF_H);
        const viewW = rect.width / Math.max(0.01, cssK);
        const along = (event.clientX - rect.left) * (viewW / Math.max(1, rect.width)) - viewW / 2;
        const half = CARD_W / 2;
        if (along > half) stepBy(1);
        else if (along < -half) stepBy(-1);
        return;
      }

      // A brisk short swipe (> 35px, < 1 step) still snaps cleanly by 1 card
      const dx = drag.lastX - drag.startX;
      const dy = drag.lastY - drag.startY;
      if (drag.lastStep === 0 && Math.abs(dx) > Math.abs(dy) && Math.abs(dx) >= 35) {
        stepBy(dx < 0 ? 1 : -1);
      }
    };

    const onKeyDown = event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      event.stopPropagation();
      if (busyRef.current) return;
      stepBy(event.key === 'ArrowLeft' ? -1 : 1);
    };

    stage.addEventListener('pointerdown', onPointerDown, { capture: true });
    stage.addEventListener('pointermove', onPointerMove, { capture: true });
    stage.addEventListener('pointerup', finishPointer, { capture: true });
    stage.addEventListener('pointercancel', finishPointer, { capture: true });
    stage.addEventListener('lostpointercapture', finishPointer, { capture: true });
    stage.addEventListener('keydown', onKeyDown, { capture: true });

    return () => {
      stage.removeEventListener('pointerdown', onPointerDown, { capture: true });
      stage.removeEventListener('pointermove', onPointerMove, { capture: true });
      stage.removeEventListener('pointerup', finishPointer, { capture: true });
      stage.removeEventListener('pointercancel', finishPointer, { capture: true });
      stage.removeEventListener('lostpointercapture', finishPointer, { capture: true });
      stage.removeEventListener('keydown', onKeyDown, { capture: true });
    };
  }, []);

  const activeIdx = Math.max(0, ORDERED_TOOL_IDS.indexOf(activeToolId));
  const activeTool = tools[ORDERED_TOOL_IDS[activeIdx]];
  const groupLabel = GROUP_BY_TOOL[activeTool.id] || 'Tools';
  const stageBg = isDark ? '#000000' : '#edf2fa';

  const carouselStyle = useMemo(
    () => ({
      width: '100%',
      height: '100%',
      aspectRatio: 'auto',
    }),
    []
  );

  return (
    <div className="dust-rail" data-busy={busy}>
      <div className="dust-rail-bar">
        <button
          type="button"
          className="finder-trigger"
          disabled={busy}
          onClick={onOpenFinder}
          aria-haspopup="dialog"
        >
          <span className="island-icon" dangerouslySetInnerHTML={{ __html: iconMarkup(icons.search) }} />
          <span>Find a tool</span>
          <kbd>{modKey} K</kbd>
        </button>

        <div className="dust-rail-status" aria-live="polite">
          <span className="dust-rail-group">{groupLabel}</span>
          <span className="dust-rail-sep">·</span>
          <span className="dust-rail-count">
            {String(activeIdx + 1).padStart(2, '0')} / {ORDERED_TOOL_IDS.length}
          </span>
        </div>

        <div className="dust-rail-nav">
          <button
            type="button"
            className="dust-arrow-btn"
            disabled={busy}
            aria-label="Previous tool"
            onClick={() => !busy && stepBy(-1)}
          >
            ‹
          </button>
          <button
            type="button"
            className="dust-arrow-btn"
            disabled={busy}
            aria-label="Next tool"
            onClick={() => !busy && stepBy(1)}
          >
            ›
          </button>
        </div>
      </div>

      <div ref={stageRef} className="dust-stage" style={{ cursor: 'grab', touchAction: 'pan-y' }}>
        {cards.length > 0 && (
          <DustCarousel
            images={cards}
            background={stageBg}
            cardWidth={CARD_W}
            cardHeight={CARD_H}
            spacing={0.9}
            radius={28}
            sideDepth={3.5}
            dissolve={1.6}
            ragged={4.5}
            dust={{ size: 3.4, density: 6, reach: 5.5, fan: 4.5 }}
            advanced={{ pitch: 380, depthPower: 1.4, speckle: 0.22, fadeOut: 1.45 }}
            autoplay={false}
            scrollSensitivity={0}
            dragSensitivity={0}
            style={carouselStyle}
          />
        )}
      </div>
    </div>
  );
}
