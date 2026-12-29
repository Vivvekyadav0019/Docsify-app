import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';

const FORMATS = [
  { value: 'image/png', label: 'PNG' },
  { value: 'image/jpeg', label: 'JPG' },
];

export function FormatToggle({ select, disabled }) {
  const [value, setValue] = useState(select.value);

  useEffect(() => {
    const sync = () => setValue(select.value);
    select.addEventListener('change', sync);
    return () => select.removeEventListener('change', sync);
  }, [select]);

  const choose = next => {
    if (disabled || next === value) return;
    select.value = next;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  };

  return (
    <div className="format-toggle" role="radiogroup" aria-label="Export image format">
      {FORMATS.map(item => {
        const active = value === item.value;
        return (
          <button
            key={item.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            className="format-toggle-btn"
            onClick={() => choose(item.value)}
          >
            {active && (
              <motion.span
                layoutId="format-toggle-pill"
                className="format-toggle-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 32 }}
              />
            )}
            <span className="format-toggle-label">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
