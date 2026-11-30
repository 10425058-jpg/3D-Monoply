import React from 'react';
import SoloApp from '../App';
import { PresentationProvider } from '../presentation/PresentationProvider';
import type { GraphicsQuality } from '../loading/graphicsQuality';

/** Imported only after Solo is selected; the existing store stays cached between visits. */
export default function SoloGame(props: { onHome: () => void; quality: GraphicsQuality; setQuality: (quality: GraphicsQuality) => void }) {
  return <PresentationProvider><SoloApp {...props} /></PresentationProvider>;
}
