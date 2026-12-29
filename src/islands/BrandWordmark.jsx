import React, { useEffect, useState } from 'react';
import PixelDrift from '../components/originkit/ui/pixeldrift.tsx';

export function BrandWordmark({ text = 'Docsify' }) {
  const [isDark, setIsDark] = useState(() => document.documentElement.dataset.theme === 'dark');

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.dataset.theme === 'dark');
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  return (
    <div className="vector-wordmark-slot" aria-hidden="true">
      <PixelDrift
        text={text}
        colors={isDark ? ['#ffffff', '#a3e635', '#f5f5f5'] : ['#0e1e38', '#65a30d', '#0e1e38']}
        mode="onEnter"
        replay={false}
        position="above"
        particleSize={9}
        particleCount={50}
        mouseEnabled={true}
        mouseRadius={48}
        mouseForce={28}
        fontSize={108}
        autoFit={true}
        transition={{ type: 'tween', duration: 0.7, ease: 'easeOut' }}
        style={{
          minWidth: 0,
          minHeight: 0,
          width: '100%',
          height: '100%',
        }}
      />
    </div>
  );
}
