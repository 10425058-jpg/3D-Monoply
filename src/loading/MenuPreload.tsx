import React, { useEffect, useState } from 'react';
import type { GraphicsQuality } from './graphicsQuality';
import { loadingArtwork } from './LoadingScreen';

export function MenuPreload({ quality }: { quality: GraphicsQuality }) {
  const [Assets, setAssets] = useState<React.ComponentType<{ quality: GraphicsQuality }>>();
  useEffect(() => {
    let active = true;
    const artwork = document.createElement('link');
    const start = () => {
      artwork.rel = 'prefetch';
      artwork.as = 'image';
      artwork.href = loadingArtwork;
      document.head.append(artwork);
      void import('./SceneAssetPreloader').then(({ default: Preloader }) => {
        if (active) setAssets(() => Preloader);
      }, () => { /* Entry provides recovery if its module is also unavailable. */ });
    };
    const idle = typeof window.requestIdleCallback === 'function';
    const handle = idle ? window.requestIdleCallback(start, { timeout: 1200 }) : window.setTimeout(start, 0);
    return () => {
      active = false;
      artwork.remove();
      if (idle) window.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
    };
  }, []);
  return Assets ? <Assets quality={quality} /> : null;
}
