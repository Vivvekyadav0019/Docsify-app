import React, { useEffect, useRef, useState } from 'react';
import { iconMarkup, icons } from '../config/icons.js';

const UNDO_WINDOW_MS = 8000;

export function ClearButton({ disabled, onClear, onUndo, onExpire }) {
  const [undoMode, setUndoMode] = useState(false);
  const [progress, setProgress] = useState(1);
  const pausedRef = useRef(false);
  const remainingRef = useRef(UNDO_WINDOW_MS);
  const lastTickRef = useRef(0);

  useEffect(() => {
    if (!undoMode) return undefined;
    lastTickRef.current = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;
      if (pausedRef.current) return;
      remainingRef.current = Math.max(0, remainingRef.current - delta);
      setProgress(remainingRef.current / UNDO_WINDOW_MS);
      if (remainingRef.current <= 0) {
        clearInterval(id);
        setUndoMode(false);
        onExpire?.();
      }
    }, 50);
    return () => clearInterval(id);
  }, [undoMode, onExpire]);

  const handleClick = () => {
    if (disabled) return;
    if (!undoMode) {
      remainingRef.current = UNDO_WINDOW_MS;
      pausedRef.current = false;
      setProgress(1);
      setUndoMode(true);
      onClear?.();
    } else {
      setUndoMode(false);
      onUndo?.();
    }
  };

  return (
    <button
      type="button"
      className="clear-fuse-btn"
      data-undo={undoMode}
      disabled={disabled}
      onClick={handleClick}
      onMouseEnter={() => { pausedRef.current = true; }}
      onMouseLeave={() => { pausedRef.current = false; }}
      onFocus={() => { pausedRef.current = true; }}
      onBlur={() => { pausedRef.current = false; }}
    >
      <span
        className="island-icon"
        dangerouslySetInnerHTML={{ __html: iconMarkup(undoMode ? icons.reset : icons.trash) }}
      />
      <span>{undoMode ? 'Undo clear' : 'Clear queue'}</span>
      {undoMode && (
        <span
          className="clear-fuse-bar"
          aria-hidden="true"
          style={{ transform: `scaleX(${progress})` }}
        />
      )}
    </button>
  );
}
