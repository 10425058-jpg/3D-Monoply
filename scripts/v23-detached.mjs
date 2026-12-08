import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';
import { preview } from 'vite';
import puppeteer from 'puppeteer-core';

const [dist, side] = process.argv.slice(2);
assert(dist && ['before', 'after'].includes(side), 'Supply a build and comparison side');
const cycles = Number(process.env.V23_EXIT_CYCLES ?? 3);
assert(Number.isInteger(cycles) && cycles >= 2 && cycles <= 20, 'Use 2 to 20 Solo exits');
const output = process.env.V23_OUTPUT ?? 'docs/v23-performance/evidence';
const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist }, preview: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    pipe: true,
    args: ['--disable-direct-composition',
      ...(process.env.GPU_ADAPTER_LUID ? [`--use-adapter-luid=${process.env.GPU_ADAPTER_LUID}`] : [])],
  });
  const page = await browser.newPage();
  const viewport = { width: 1920, height: 1080, deviceScaleFactor: 1 };
  const cdp = await page.createCDPSession();
  await page.setViewport(viewport);
  await page.evaluateOnNewDocument(() => localStorage.setItem('monopoly-graphics-quality', 'balanced'));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?soloTest#solo`);
  const readings = [];
  for (let cycle = 0; cycle < cycles * 2; cycle++) {
    const solo = cycle % 2 === 0;
    await page.evaluate(solo => { location.hash = solo ? 'solo' : 'home'; }, solo);
    await (await page.waitForFunction(solo => !!document.querySelector(solo
      ? '.monopoly-app:not([inert])' : '.main-menu-play.solo'), { timeout: 90_000 }, solo)).dispose();
    await pause(1500);
    await cdp.send('HeapProfiler.collectGarbage');
    const m = await page.metrics();
    const glbRequests = await page.evaluate(() => performance.getEntriesByType('resource')
      .filter(entry => new URL(entry.name).pathname.endsWith('.glb')).length);
    readings.push({ mode: solo ? 'Solo' : 'Menu', heapBytes: m.JSHeapUsedSize, nodes: m.Nodes, listeners: m.JSEventListeners, glbRequests });
  }
  const { detachedNodes } = await cdp.send('DOM.getDetachedDomNodes');
  const retainedGameplayTrees = detachedNodes.filter(({ treeNode }) =>
    treeNode.nodeName === 'MAIN' && treeNode.attributes?.includes('monopoly-app')).map(({ retainedNodeIds }) => retainedNodeIds.length);
  const result = { chrome: await browser.version(), viewport, quality: 'balanced', readings, retainedGameplayTrees };
  await mkdir(output, { recursive: true });
  await writeFile(`${output}/detached-${side}.json`, JSON.stringify(result, null, 2) + '\n');
  console.log(side, 'Detached gameplay tree sizes', retainedGameplayTrees);
  if (process.env.V23_EXPECT_BOUNDED === '1') {
    assert(retainedGameplayTrees.length <= 1, 'Exited game pages must not accumulate');
    const menus = readings.filter(reading => reading.mode === 'Menu');
    assert(menus.at(-1).nodes <= menus[0].nodes, 'Menu DOM count grows across re-entry');
    assert(menus.at(-1).listeners <= menus[0].listeners, 'Menu listener count grows across re-entry');
    assert.equal(menus.at(-1).glbRequests, menus[0].glbRequests, 'Re-entry should reuse the decoded GLBs');
  }
} finally {
  await browser?.close();
  await server.close();
}
