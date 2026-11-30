export type GraphicsQuality = 'low' | 'balanced' | 'high';

export function initialGraphicsQuality(): GraphicsQuality {
  try {
    const saved = localStorage.getItem('monopoly-graphics-quality');
    if (saved === 'low' || saved === 'balanced' || saved === 'high') return saved;
  } catch {
    // Device defaults still apply when storage is unavailable.
  }
  const cores = navigator.hardwareConcurrency || 8;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 8;
  return cores <= 4 || memory <= 4 ? 'low' : 'balanced';
}
