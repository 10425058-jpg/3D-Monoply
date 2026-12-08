type AtlasLevel = { data: Uint8Array; width: number; height: number };

function downsample({ data, width, height }: AtlasLevel): AtlasLevel {
  const nextWidth = Math.max(1, width >> 1);
  const nextHeight = Math.max(1, height >> 1);
  const result = new Uint8Array(nextWidth * nextHeight * 4);
  const evenWidth = width >= 2 && (width & 1) === 0;
  const evenHeight = height >= 2 && (height & 1) === 0;
  const rowStride = width * 4;
  for (let y = 0; y < nextHeight; y++) {
    const topRow = (y * 2) * rowStride;
    const bottomRow = (evenHeight ? y * 2 + 1 : Math.min(y * 2 + 1, height - 1)) * rowStride;
    let out = y * nextWidth * 4;
    for (let x = 0; x < nextWidth; x++, out += 4) {
      const leftOff = x * 8;
      const rightOff = evenWidth ? leftOff + 4 : Math.min(x * 2 + 1, width - 1) * 4;
      const a = topRow + leftOff, b = topRow + rightOff;
      const c = bottomRow + leftOff, d = bottomRow + rightOff;
      const aa = data[a + 3], ab = data[b + 3], ac = data[c + 3], ad = data[d + 3];
      const alpha = aa + ab + ac + ad;
      if (alpha > 0) {
        const inv = 1 / alpha;
        // Normalize covered colors before filtering through the cutout. Empty
        // texels retain the RGB padding without diluting the petals' color.
        result[out] = ((data[a] * aa + data[b] * ab + data[c] * ac + data[d] * ad) * inv + 0.5) | 0;
        result[out + 1] = ((data[a + 1] * aa + data[b + 1] * ab + data[c + 1] * ac + data[d + 1] * ad) * inv + 0.5) | 0;
        result[out + 2] = ((data[a + 2] * aa + data[b + 2] * ab + data[c + 2] * ac + data[d + 2] * ad) * inv + 0.5) | 0;
      } else {
        result[out] = ((data[a] + data[b] + data[c] + data[d]) * 0.25 + 0.5) | 0;
        result[out + 1] = ((data[a + 1] + data[b + 1] + data[c + 1] + data[d + 1]) * 0.25 + 0.5) | 0;
        result[out + 2] = ((data[a + 2] + data[b + 2] + data[c + 2] + data[d + 2]) * 0.25 + 0.5) | 0;
      }
      result[out + 3] = (alpha * 0.25 + 0.5) | 0;
    }
  }
  return { data: result, width: nextWidth, height: nextHeight };
}

export function blossomMipmaps(atlas: AtlasLevel): AtlasLevel[] {
  const levels = [atlas];
  let raw = atlas;
  for (let level = 1; raw.width > 1 || raw.height > 1; level++) {
    raw = downsample(raw);
    // Small sprays lose coverage at the alpha cutoff. Recover it gradually
    // across mip levels and keep each resample independent of earlier gains.
    const gain = 1 + Math.min(.24, Math.max(0, (level - 2) * .07));
    const data = gain === 1 ? raw.data : raw.data.slice();
    if (gain > 1) {
      for (let i = 3; i < data.length; i += 4) data[i] = Math.min(255, Math.round(data[i] * gain));
    }
    levels.push({ ...raw, data });
  }
  return levels;
}
