import React, { useEffect, useState } from 'react';
import VelourBolster from '../components/originkit/ui/velour-bolster.tsx';

const VELOUR_ADVANCED = {
  hem: 5,
  nap: 100,
  fuzz: 0.45,
  glow: 0,
  pile: 100,
  sheen: 100,
  shadow: 28,
  wrinkles: 100,
  lightAngle: 35,
  lightHeight: 41,
};

const VELOUR_RESPONSE = {
  reach: 0,
  puff: 5,
  bulge: 5,
  press: 5,
  wobble: 5,
  drag: 5,
  ripple: 5,
  release: 0.65,
};

export function VelourActionButton({
  text,
  disabled = false,
  secondary = false,
  visible = true,
  onClick,
  width = 236,
}) {
  const [isDark, setIsDark] = useState(() => document.documentElement.dataset.theme === 'dark');

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.dataset.theme === 'dark');
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  if (!visible) return null;

  const fabric = secondary
    ? isDark
      ? '#2b3342'
      : '#3b4d68'
    : '#4B8A10';

  const textColor = isDark ? '#f5f8ff' : '#ffffff';
  const stageW = Math.round(width + 96);
  const stageH = 140;
  // Scale VelourBolster reference coordinates to fit neatly inside stageW x stageH
  const s = Math.min(stageH, stageW / 1.5);
  const u = s / 800;
  const bhRef = 52 / u;
  const bwRef = width / u;

  return (
    <div
      className="velour-slot"
      data-disabled={disabled}
      aria-disabled={disabled || undefined}
      style={{ width, height: 58 }}
    >
      <div
        className="velour-canvas-wrap"
        style={{
          width: stageW,
          height: stageH,
        }}
      >
        <VelourBolster
          text={text}
          background="transparent"
          fabric={fabric}
          textColor={textColor}
          buttonWidth={bwRef}
          buttonHeight={bhRef}
          radius={Math.round(bhRef / 2)}
          drift={5}
          font={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 800 }}
          response={VELOUR_RESPONSE}
          advanced={VELOUR_ADVANCED}
          onClick={() => {
            if (!disabled) onClick?.();
          }}
          style={{
            width: '100%',
            height: '100%',
            aspectRatio: 'auto',
          }}
        />
      </div>
    </div>
  );
}
