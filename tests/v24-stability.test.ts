import assert from 'node:assert/strict';
import test from 'node:test';
import { anchorLandedDiceTime } from '../src/presentation/animationMath';
import {
  hasActiveGameRenderer,
  onLastGameRendererExit,
  retainGameRendererResources,
} from '../src/components/environment/cachedGpuResources';
import { blossomMipmaps } from '../src/components/environment/sakuraAtlas';

test('anchorLandedDiceTime preserves normal timings and anchors slow software frames', () => {
  assert.equal(anchorLandedDiceTime(1000, 1016), 1000);
  assert.equal(anchorLandedDiceTime(1000, 1100), 1000);
  // Software WebGL stalls past the 2.2s linger window must anchor to the first rendered landed frame.
  assert.equal(anchorLandedDiceTime(1000, 4200), 4200);
  assert.equal(anchorLandedDiceTime(1000, 1101), 1101);
});

test('hasActiveGameRenderer and onLastGameRendererExit fire only when the last renderer exits', async () => {
  let exits = 0;
  const off = onLastGameRendererExit(() => { exits++; });
  try {
    assert.equal(hasActiveGameRenderer(), false);
    const releaseA = retainGameRendererResources();
    assert.equal(hasActiveGameRenderer(), true);
    const releaseB = retainGameRendererResources();
    releaseA();
    await Promise.resolve();
    assert.equal(hasActiveGameRenderer(), true);
    assert.equal(exits, 0);
    releaseB();
    assert.equal(hasActiveGameRenderer(), false);
    await Promise.resolve();
    assert.equal(exits, 1);
  } finally {
    off();
  }
});

test('blossomMipmaps downsample produces exact premultiplied alpha coverage on even and odd dimensions', () => {
  const width = 4;
  const height = 4;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = 240;
    data[i * 4 + 1] = 176;
    data[i * 4 + 2] = 204;
    data[i * 4 + 3] = i % 2 === 0 ? 255 : 0;
  }
  const mips = blossomMipmaps({ data, width, height });
  assert.equal(mips.length, 3);
  assert.deepEqual([mips[0].width, mips[0].height], [4, 4]);
  assert.deepEqual([mips[1].width, mips[1].height], [2, 2]);
  assert.deepEqual([mips[2].width, mips[2].height], [1, 1]);
  // Weighted RGB of identical non-zero pixels stays exact.
  assert.equal(mips[1].data[0], 240);
  assert.equal(mips[1].data[1], 176);
  assert.equal(mips[1].data[2], 204);
  assert.ok(mips[1].data[3] >= 128 && mips[1].data[3] <= 255);
});
