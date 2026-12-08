import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { cpus, totalmem } from 'node:os';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';
import { summarizeFrames } from './v23-frame-summary.mjs';
import { capture as trace } from './chrome-frame-trace.mjs';

const [mode, dist, side] = process.argv.slice(2);
assert(['soak', 'session', 'perf', 'profile', 'mobile', 'trace'].includes(mode) && dist && ['before', 'after'].includes(side),
  'Usage: node scripts/v23-review.mjs soak|session|perf|profile|mobile|trace <production directory> before|after');
const out = process.env.V23_OUTPUT ?? 'docs/v23-performance/evidence';
const suffix = process.env.V23_RUN ? `-${process.env.V23_RUN}` : '';
await mkdir(out, {recursive:true});
const save = (name, value) => writeFile(join(out, name + suffix + '.json'), JSON.stringify(value, null, 2) + '\n');
const viewport = mode === 'mobile' ? {width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true} :
  {width:1920,height:1080,deviceScaleFactor:1};
const server = await preview({configFile:false,publicDir:false,build:{outDir:dist},preview:{host:'127.0.0.1',port:0}});
let browser;
const board = [[0,35,37],[0,.5,0]];
const wait = async (page,fn,...args) => (await page.waitForFunction(fn,{timeout:120000,polling:100},...args)).dispose();
const frame = page => page.evaluate(()=>new Promise(resolve=>{
  const off=window.__graphicsAudit.observeRender(()=>{off();resolve()});
}));
async function camera(page, pose) {
  await page.evaluate(([eye,target])=>window.__graphicsAudit.camera(eye,target,true),pose);
  await frame(page); await frame(page);
}
function installProbes(quality, profile) {
  localStorage.setItem('monopoly-graphics-quality', quality);
  localStorage.setItem('monopoly-audio-muted', 'true');
  let seed = 10425058;
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  if (!profile) return;
  const stats = { subDataBytes: 0, subDataCalls: 0, newBuffers: 0, deletedBuffers: 0,
    shaderCompiles: 0, programLinks: 0, linkStatusMs: 0, longTasks: [], react: {} };
  const renderers = new Map();
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    inject(renderer) {
      const id = renderers.size + 1;
      renderers.set(id, renderer.rendererPackageName);
      return id;
    },
    onCommitFiberRoot(id, root) {
      const renderer = renderers.get(id) ?? 'unknown';
      const count = stats.react[renderer] ??= { commits: 0, componentsWithWork: 0 };
      count.commits++;
      const visit = node => {
        for (let fiber = node; fiber; fiber = fiber.sibling) {
          // React 18 PerformedWork. Count committed component work in both reconciler roots.
          if (fiber.flags & 1 && (typeof fiber.type === 'function' || typeof fiber.type?.type === 'function')) {
            count.componentsWithWork++;
          }
          if (fiber.child) visit(fiber.child);
        }
      };
      visit(root.current);
    },
    onCommitFiberUnmount() {},
  };
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) stats.longTasks.push(entry.duration);
  }).observe({ type: 'longtask', buffered: true });
  const prototype = WebGL2RenderingContext.prototype;
  for (const [method, counter] of Object.entries({
    createBuffer: 'newBuffers', deleteBuffer: 'deletedBuffers', compileShader: 'shaderCompiles', linkProgram: 'programLinks',
  })) {
    const original = prototype[method];
    prototype[method] = function (...args) {
      stats[counter]++;
      return original.apply(this, args);
    };
  }
  const upload = prototype.bufferSubData;
  prototype.bufferSubData = function (...args) {
    const [, , data, start = 0, count = 0] = args;
    const elementBytes = data.BYTES_PER_ELEMENT ?? 1;
    if (args[0] === this.ARRAY_BUFFER) {
      stats.subDataBytes += (count || data.byteLength / elementBytes - start) * elementBytes;
      stats.subDataCalls++;
    }
    return upload.apply(this, args);
  };
  const parameter = prototype.getProgramParameter;
  prototype.getProgramParameter = function (program, key) {
    if (key !== this.LINK_STATUS) return parameter.call(this, program, key);
    const start = performance.now();
    try { return parameter.call(this, program, key); }
    finally { stats.linkStatusMs += performance.now() - start; }
  };
  window.__v23Probe = stats;
}
async function visit(quality, task) {
  const ctx=await browser.createBrowserContext(), page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error') console.error(m.text())});
  try {
    await page.setViewport(viewport);
    await page.setRequestInterception(true);
    page.on('request',r=>r.url().startsWith('https://fonts.googleapis.com/') ? r.respond({contentType:'text/css',body:''}) : r.continue());
    await page.evaluateOnNewDocument(installProbes, quality, mode === 'profile');
    await page.bringToFront();
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/?soloTest&graphicsAudit#solo',{waitUntil:'domcontentloaded'});
    await wait(page,()=>window.__soloTest && window.__graphicsAudit && window.__centralCityAudit?.ready &&
      window.__phase2Environment?.ready && window.__graphicsAudit.islands().islands.filter(i=>i.statueDraws>0).length===4 &&
      document.querySelector('.monopoly-app:not([inert])'));
    const meta=await page.evaluate(()=>window.__graphicsAudit.metadata());
    console.log(mode,side,quality,meta.renderer);
    await task(page,meta);
    assert.deepEqual(errors,[]);
  } finally {await ctx.close()}
}
async function fixture(page,name) {
  await page.evaluate(n=>window.__soloTest.fixture(n),name);
  await wait(page,()=>document.querySelector('.monopoly-app:not([inert])') && document.querySelector('.fantasy-roll:enabled'));
  await frame(page);
}
const roll = (page, faces = [2, 4]) => page.evaluate(faces => {
  const orig=Math.random; try {
    Math.random=()=>faces.length?(faces.shift()-.5)/6:orig();
    const b=document.querySelector('.fantasy-roll:enabled'); if(!b) throw Error('Roll unavailable'); b.click();
  } finally {Math.random=orig}
}, faces);
async function windowSample(page,action) {
  await page.evaluate(()=>window.__graphicsAudit.start());
  await action();
  return summarizeFrames(await page.evaluate(() => window.__graphicsAudit.stop().samples));
}
async function soak(page,meta) {
  const start=performance.now(), samples=[];
  // A continuous visible scene with real turn presentation, repeated match starts and no forced GC during a sample.
  const cdp=await page.createCDPSession();
  while(performance.now()-start<30*60*1000) {
    await fixture(page,'arcade-evolution');
    await roll(page);
    await wait(page,()=>window.__soloTest.state().turnPhase==='LANDED_ACTION');
    await camera(page,board);
    const frameStats=await windowSample(page,()=>pause(10000));
    await cdp.send('HeapProfiler.collectGarbage');
    const m=await page.metrics();
    samples.push({seconds:(performance.now()-start)/1000,frames:frameStats,heap:m.JSHeapUsedSize,nodes:m.Nodes,listeners:m.JSEventListeners});
    await save('soak-'+side,{meta,conditions,samples});
    if(samples.length%10===0) console.log('soak',side,samples.at(-1).seconds);
  }
}

async function session(page, meta) {
  const durationSeconds = Number(process.env.V23_SESSION_SECONDS ?? 1800);
  assert(Number.isInteger(durationSeconds) && durationSeconds >= 15, 'Session duration must be at least 15 seconds');
  const landings = [6, 8, 9, 11];
  await fixture(page, 'arcade-evolution');
  const gameId = await page.evaluate(() => {
    window.__soloTest.setSpeed(1);
    return window.__soloTest.state().gameId;
  });
  await camera(page, board);
  const cdp = await page.createCDPSession();
  const samples = [];
  const start = performance.now();
  function clickAction(label) {
    return page.evaluate(label => {
      const button = [...document.querySelectorAll('.action-tray button:enabled')]
        .find(button => button.textContent.trim() === label);
      if (!button) throw new Error('Action unavailable: ' + label);
      button.click();
    }, label);
  }
  while (performance.now() - start < durationSeconds * 1000) {
    const seat = await page.evaluate(landings => {
      const seat = window.__soloTest.state().currentPlayerIndex;
      window.__soloTest.prepareArcadeVisit(landings[seat]);
      return seat;
    }, landings);
    const frames = await windowSample(page, async () => {
      await roll(page, [1, 2]);
      await wait(page, () => ['LANDED_ACTION', 'END_TURN'].includes(window.__soloTest.state().turnPhase));
      if (await page.evaluate(() => window.__soloTest.state().turnPhase === 'LANDED_ACTION')) {
        await clickAction('Buy');
        await wait(page, () => window.__soloTest.state().turnPhase === 'END_TURN');
      }
      await pause(6000);
    });
    await clickAction('End Turn');
    await wait(page, () => document.querySelector('.fantasy-roll:enabled'));
    assert.equal(await page.evaluate(() => window.__soloTest.state().gameId), gameId, 'The session stays in the same live game');
    await cdp.send('HeapProfiler.collectGarbage');
    const { JSHeapUsedSize, Nodes, JSEventListeners } = await page.metrics();
    samples.push({ seconds: (performance.now() - start) / 1000, seat, frames,
      heap: JSHeapUsedSize, nodes: Nodes, listeners: JSEventListeners });
    await save('session-' + side, { durationSeconds, gameId, meta, conditions, samples });
    if (samples.length % 10 === 0) console.log('session', side, samples.length, samples.at(-1).seconds);
  }
}
async function perf(page,meta){
  const runs={};
  const cdp=await page.createCDPSession();
  const startup = await page.evaluate(() => ({
    marksMs: Object.fromEntries(performance.getEntriesByType('mark')
      .filter(entry => entry.name.startsWith('game-loading:')).map(entry => [entry.name, entry.startTime])),
    glbRequests: performance.getEntriesByType('resource').filter(entry => new URL(entry.name).pathname.endsWith('.glb')).length,
  }));
  async function sample(name,action){runs[name]=await windowSample(page,action); console.log(name,runs[name].fps.toFixed(1));await persist()}
  const persist=()=>save(mode+'-'+side,{conditions,meta,startup,runs});
  await fixture(page,'arcade-gallery-empty');await camera(page,board);await pause(1500);
  await sample('idle',()=>pause(6000));
  for(const kind of ['orbit','zoom']) await sample(kind,()=>page.evaluate(kind=>new Promise(resolve=>{
    let start; const step=t=>{start??=t;const k=Math.min(1,(t-start)/6000);
      const a=kind==='orbit'?(k-.5)*Math.PI*.72:0, r=kind==='orbit'?45:40-17*Math.sin(k*Math.PI);
      window.__graphicsAudit.camera([Math.sin(a)*r,r*.84,Math.cos(a)*r],[0,.5,0],true);
      if(k<1)requestAnimationFrame(step);else resolve()};requestAnimationFrame(step)
  }),kind));
  await camera(page,board);
  const turns={ROLLING:[],MOVING:[]};
  for(let i=0;i<3;i++){
    await fixture(page,'arcade-evolution');
    await page.evaluate(()=>{
      window.__soloTest.setSpeed(1);const audit=window.__graphicsAudit, result={};let prev;
      window.__v23Turn=new Promise(resolve=>{
        const off=window.__soloTest.observeTurn(({phase})=>{
          if(prev===phase)return;
          if(prev==='ROLLING'||prev==='MOVING')result[prev]=audit.stop().samples;
          prev=phase;
          if(phase==='ROLLING'||phase==='MOVING')audit.start();
          if(phase==='LANDED_ACTION'){off();resolve(result)}
        })
      })
    });
    await roll(page);await wait(page,()=>window.__soloTest.state().turnPhase==='LANDED_ACTION');
    const taken=await page.evaluate(()=>window.__v23Turn);
    for(const k of Object.keys(turns))turns[k].push(...taken[k]);
  }
  for (const k of Object.keys(turns)) runs[k] = summarizeFrames(turns[k]);
  await persist();
  await page.evaluate(()=>[...document.querySelectorAll('.action-tray button')].find(b=>b.textContent.trim()==='Build').click());
  const buy = '.evolution-footer button.is-primary';
  const transact = () => mode === 'mobile' ? page.$eval(buy, button => button.click()) : page.click(buy);
  await wait(page,()=>document.querySelector('.evolution-footer button')?.textContent.includes('Buy'));
  await sample('purchaseWithCoinTransfer', async () => { await transact(); await pause(1800); });
  await wait(page,()=>document.querySelector('.evolution-footer button')?.textContent.includes('House'));
  await sample('upgradeWithNotifications', async () => { await transact(); await pause(1800); });
  await wait(page,()=>window.__graphicsAudit.arcade().buildings.some(b=>b.level===1));
  await page.evaluate(()=>{
    const {properties}=window.__soloTest.fixture('arcade-gallery');
    [1,3,6,8,9,11,13,14,16,18,19,21,23,24,26,27,29,31,32,34,37,39].forEach((id,i)=>Object.assign(properties[id],{ownerId:i%4,developmentLevel:3}));
    window.__centralCityAudit.previewLevel(5)
  });
  await wait(page,()=>window.__graphicsAudit.arcade().buildings.length===22 && window.__centralCityAudit.snapshot().level===5);
  await camera(page,board);await pause(1000);await sample('lateGame',()=>pause(6000));
  const heap=await cdp.send('Runtime.getHeapUsage');
  await save(mode+'-'+side,{conditions,meta,startup,runs,heap});
}

async function profile(page, meta) {
  const cdp = await page.createCDPSession();
  const readProbe = () => page.evaluate(() => window.__v23Probe);
  const startup = await readProbe();
  await fixture(page, 'arcade-gallery-empty');
  await camera(page, board);
  await pause(1000);
  const idleStart = await readProbe();
  const idle = await windowSample(page, () => pause(5000));
  const idleEnd = await readProbe();
  // A diagnostic only. Bracket the isolated layer test with the authored scene.
  assert(await page.evaluate(() => window.__graphicsAudit.environmentLayer('low-cloud-deck', false)));
  await pause(750);
  const withoutCloudDeck = await windowSample(page, () => pause(5000));
  await page.evaluate(() => window.__graphicsAudit.environmentLayer('low-cloud-deck', true));
  await pause(750);
  const restored = await windowSample(page, () => pause(5000));
  await page.evaluate(() => {
    const { properties } = window.__soloTest.fixture('arcade-evolution');
    for (const [index, id] of [1,3,8,9,11,13,14,16,18,19,21,23,24,26,27,29,31,32,34,37,39].entries()) {
      Object.assign(properties[id], { ownerId: index % 4, developmentLevel: (index % 3) + 1 });
    }
  });
  await wait(page, () => document.querySelector('.monopoly-app:not([inert]) .fantasy-roll:enabled') &&
    window.__graphicsAudit.arcade().buildings.length === 21);
  await page.evaluate(() => window.__soloTest.setSpeed(1));
  await roll(page);
  await wait(page, () => window.__soloTest.state().turnPhase === 'LANDED_ACTION');
  await page.evaluate(() => [...document.querySelectorAll('.action-tray button')].find(button => button.textContent.trim() === 'Build').click());
  await wait(page, () => document.querySelector('.evolution-footer button')?.textContent.includes('Buy'));
  await page.click('.evolution-footer button');
  await wait(page, () => document.querySelector('.evolution-footer button')?.textContent.includes('House'));
  await pause(1800);
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 16384 });
  const previous = await readProbe();
  const denseUpgrade = await windowSample(page, async () => {
    await page.click('.evolution-footer button');
    await pause(1800);
  });
  const after = await readProbe();
  const { profile } = await cdp.send('HeapProfiler.stopSampling');
  const heapSamples = profile.samples.reduce((bytes, sample) => bytes + sample.size, 0);
  await wait(page, () => window.__graphicsAudit.arcade().buildings.some(building => building.spaceId === 6 && building.level === 1));
  const upload = Object.fromEntries(['subDataBytes', 'subDataCalls', 'newBuffers', 'deletedBuffers']
    .map(key => [key, after[key] - previous[key]]));
  function reactDelta(start, end) {
    return Object.fromEntries(Object.entries(end.react).map(([renderer, counts]) =>
      [renderer, Object.fromEntries(Object.entries(counts).map(([name, count]) =>
        [name, count - (start.react[renderer]?.[name] ?? 0)]))]));
  }
  await save('profile-' + side, { conditions, meta, startup, idle, withoutCloudDeck, restored,
    denseUpgrade, upload, sampledLiveAllocationBytes: heapSamples, longTasks: after.longTasks,
    react: { idle: reactDelta(idleStart, idleEnd), upgrade: reactDelta(previous, after) } });
}

async function tracePresentation(page, meta) {
  const tracePage = await page.browser().newPage();
  try {
    await tracePage.setViewport(viewport);
    await tracePage.bringToFront();
    const control = await tracePage.evaluate(ms => new Promise(resolve => {
      const canvas = document.body.appendChild(document.createElement('canvas'));
      canvas.width = innerWidth;
      canvas.height = innerHeight;
      const gl = canvas.getContext('webgl2', { alpha: false, powerPreference: 'high-performance' });
      const start = performance.now(), times = [];
      let last = start;
      function step(now) {
        gl.clear(gl.COLOR_BUFFER_BIT);
        times.push({ frameMs: now - last });
        last = now;
        if (now - start < ms) requestAnimationFrame(step);
        else resolve(times.slice(1));
      }
      requestAnimationFrame(step);
    }), 4000);
    await page.bringToFront();
    await fixture(page, 'arcade-gallery-empty');
    await camera(page, board);
    const cdp = await page.createCDPSession();
    const label = 'v23-' + side;
    const run = await trace(cdp, out, label, async () => {
      await page.evaluate(label => performance.mark(`pacing:${label}:begin`), label);
      const frameStats = await windowSample(page, () => pause(4000));
      await page.evaluate(label => performance.mark(`pacing:${label}:end`), label);
      return { frameStats };
    });
    await save('trace-' + side, { conditions, meta, control: summarizeFrames(control), ...run });
  } finally {
    await tracePage.close();
  }
}

function powerPlan() {
  if (process.platform !== 'win32') return null;
  try { return execFileSync('powercfg', ['/getactivescheme'], { encoding: 'utf8' }).trim(); }
  catch { return null; }
}

let conditions;
try {
  const headless = process.env.V23_HEADED !== '1';
  const noDirectComposition = ['soak', 'session', 'profile'].includes(mode) || process.env.V23_DISABLE_DIRECT_COMPOSITION === '1';
  const args = ['--no-first-run', '--no-default-browser-check'];
  if (!headless) args.push('--window-size=2000,1200');
  if (process.env.GPU_ADAPTER_LUID) args.push('--use-adapter-luid=' + process.env.GPU_ADAPTER_LUID);
  if (noDirectComposition) args.push('--disable-direct-composition');
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless, pipe: true, protocolTimeout: 180000, args,
  });
  const cdp = await browser.target().createCDPSession();
  const system = await cdp.send('SystemInfo.getInfo');
  await cdp.detach();
  conditions = { viewport, chrome: await browser.version(), node: process.version, cpu: cpus()[0].model, ram: totalmem(),
    os: process.platform, powerPlan: powerPlan(), headless, args, gpuDevices: system.gpu.devices,
    gpuFeatureStatus: system.gpu.featureStatus };
  if (mode === 'soak') await visit('balanced', soak);
  if (mode === 'session') await visit('balanced', session);
  if (mode === 'perf' || mode === 'mobile') await visit(mode === 'mobile' ? 'low' : 'balanced', perf);
  if (mode === 'profile') await visit('balanced', profile);
  if (mode === 'trace') await visit('balanced', tracePresentation);
} finally {
  await browser?.close();
  await server.close();
}
