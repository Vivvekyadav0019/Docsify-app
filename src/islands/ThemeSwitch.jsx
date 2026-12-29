import React, { useEffect, useMemo, useState } from 'react';
import LightGlassButton from '../components/originkit/ui/light-glass-button.tsx';
import { icons } from '../config/icons.js';

function svgDataUrl(rawSvg, strokeColor) {
  const colored = rawSvg
    .replace(/stroke="currentColor"/g, `stroke="${strokeColor}"`)
    .replace(/<svg /, '<svg width="24" height="24" ');
  return `data:image/svg+xml;utf8,${encodeURIComponent(colored)}`;
}

const ITEMS = [
  { id: 'light', label: 'Light theme', svg: icons.sun },
  { id: 'dark', label: 'Dark theme', svg: icons.moon },
  { id: 'system', label: 'Follow device theme', svg: icons.monitor },
];

export function ThemeSwitch({ select }) {
  const read = () => ({
    pref: select.value,
    dark: document.documentElement.dataset.theme === 'dark',
  });
  const [state, setState] = useState(read);

  useEffect(() => {
    const sync = () => setState(read());
    select.addEventListener('change', sync);
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      select.removeEventListener('change', sync);
      observer.disconnect();
    };
  }, [select]);

  const setPref = value => {
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const iconUrls = useMemo(() => {
    const out = {};
    for (const item of ITEMS) {
      const isSelected =
        item.id === 'system'
          ? state.pref === 'system'
          : item.id === 'dark'
            ? state.dark
            : !state.dark;
      const stroke = state.dark
        ? isSelected
          ? '#ffffff'
          : '#a1a1aa'
        : isSelected
          ? '#0f172a'
          : '#52627c';
      out[item.id] = svgDataUrl(item.svg, stroke);
    }
    return out;
  }, [state.dark, state.pref]);

  return (
    <div className="glass-theme-group" role="group" aria-label="Color appearance">
      {ITEMS.map(item => {
        const isSelected =
          item.id === 'system'
            ? state.pref === 'system'
            : item.id === 'dark'
              ? state.dark
              : !state.dark;

        const fill = state.dark
          ? isSelected
            ? '#ffffff'
            : '#808080'
          : isSelected
            ? '#ffffff'
            : '#dce3ee';

        const strokeColorA = state.dark
          ? isSelected
            ? 'rgba(255, 255, 255, 0.72)'
            : 'rgba(255, 255, 255, 0.34)'
          : isSelected
            ? 'rgba(15, 23, 42, 0.42)'
            : 'rgba(15, 23, 42, 0.2)';

        const strokeColorB = state.dark
          ? isSelected
            ? 'rgba(255, 255, 255, 0.28)'
            : 'rgba(255, 255, 255, 0.12)'
          : isSelected
            ? 'rgba(15, 23, 42, 0.16)'
            : 'rgba(15, 23, 42, 0.08)';

        const lightColor = state.dark
          ? 'rgba(255, 255, 255, 0.72)'
          : isSelected
            ? 'rgba(255, 255, 255, 0.85)'
            : 'rgba(255, 255, 255, 0.45)';

        return (
          <div
            key={item.id}
            className="glass-theme-slot"
            data-active={isSelected}
            title={item.label}
            onClick={() => setPref(item.id)}
          >
            <LightGlassButton
              label={item.label}
              showText={false}
              addIcon={true}
              icon={{ image: iconUrls[item.id], side: 'left', size: 16, padding: 0, rounded: 0 }}
              padding="10px 10px"
              rounded={100}
              colors={{
                fill,
                textColor: state.dark ? '#f5f5f5' : '#112038',
              }}
              stroke={{
                type: 'gradient',
                angle: 165,
                width: isSelected ? 2 : 1,
                colorA: strokeColorA,
                colorB: strokeColorB,
              }}
              light={{
                size: 85,
                color: lightColor,
                intensity: 100,
                smoothness: 60,
              }}
              style={{
                minWidth: 0,
                minHeight: 0,
                width: 38,
                height: 38,
                boxShadow: state.dark
                  ? '0 4px 16px rgba(0, 0, 0, 0.55)'
                  : '0 4px 14px rgba(16, 32, 56, 0.08)',
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
