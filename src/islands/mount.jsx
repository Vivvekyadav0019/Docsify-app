import React from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import { BrandWordmark } from './BrandWordmark.jsx';
import { ThemeSwitch } from './ThemeSwitch.jsx';
import { ToolDustCarousel } from './ToolDustCarousel.jsx';
import { VelourActionButton } from './VelourActionButton.jsx';
import { FormatToggle } from './FormatToggle.jsx';
import { ClearButton } from './ClearButton.jsx';
import { ProgressRing } from './ProgressRing.jsx';
import './islands.css';

export function mountIslands({
  themeSelect,
  imageSelect,
  onClear,
  onUndo,
  onExpire,
  onSelectTool,
  onOpenFinder,
  onBrowse,
  onOpenCamera,
  onProcess,
  modKey,
}) {
  const themeRoot = createRoot(document.getElementById('theme-island'));
  const wordmarkRoot = createRoot(document.getElementById('hero-wordmark'));
  const carouselRoot = createRoot(document.getElementById('tool-carousel-island'));
  const browseRoot = createRoot(document.getElementById('browse-slot'));
  const cameraRoot = createRoot(document.getElementById('camera-slot'));
  const processRoot = createRoot(document.getElementById('process-slot'));
  const formatRoot = createRoot(document.getElementById('format-island'));
  const clearRoot = createRoot(document.getElementById('clear-island'));
  const progressContainer = document.getElementById('progress-island');
  const progressRoot = createRoot(progressContainer);

  flushSync(() => {
    themeRoot.render(
      <MotionConfig reducedMotion="user">
        <ThemeSwitch select={themeSelect} />
      </MotionConfig>
    );
    wordmarkRoot.render(<BrandWordmark text="Docsify" />);
  });

  return {
    update({
      busy,
      canClear,
      clearKey,
      activeToolId,
      browseLabel,
      browseSecondary,
      showCamera,
      showProcess,
      processLabel,
      processDisabled,
    }) {
      carouselRoot.render(
        <ToolDustCarousel
          activeToolId={activeToolId}
          busy={busy}
          onSelectTool={onSelectTool}
          onOpenFinder={onOpenFinder}
          modKey={modKey}
        />
      );
      browseRoot.render(
        <VelourActionButton
          text={browseLabel}
          secondary={browseSecondary}
          disabled={busy}
          visible={true}
          width={220}
          onClick={onBrowse}
        />
      );
      cameraRoot.render(
        <VelourActionButton
          text="Open camera"
          disabled={busy}
          visible={showCamera}
          width={220}
          onClick={onOpenCamera}
        />
      );
      processRoot.render(
        <VelourActionButton
          text={processLabel}
          disabled={busy || processDisabled}
          visible={showProcess}
          width={processLabel.length > 18 ? 270 : 228}
          onClick={onProcess}
        />
      );
      formatRoot.render(
        <MotionConfig reducedMotion="user">
          <FormatToggle select={imageSelect} disabled={busy} />
        </MotionConfig>
      );
      clearRoot.render(
        <ClearButton
          key={clearKey}
          disabled={busy || !canClear}
          onClear={onClear}
          onUndo={onUndo}
          onExpire={onExpire}
        />
      );
    },
    showProgress(phase, progress) {
      progressContainer.hidden = false;
      flushSync(() => {
        progressRoot.render(
          <MotionConfig reducedMotion="user">
            <ProgressRing phase={phase} progress={progress} />
          </MotionConfig>
        );
      });
    },
    hideProgress() {
      progressContainer.hidden = true;
    },
  };
}
