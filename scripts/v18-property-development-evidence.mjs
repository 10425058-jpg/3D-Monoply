import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import puppeteer from 'puppeteer-core';

const [side] = process.argv.slice(2);
assert(['before', 'after', 'previews', 'benchmark', 'solo'].includes(side));
const origin = process.env.DEVELOPMENT_URL ?? `http://127.0.0.1:${side === 'before' ? 4317 : 4319}`;
const baselineOrigin = process.env.DEVELOPMENT_BASELINE_URL ?? 'http://127.0.0.1:4317';
for (const url of [origin, baselineOrigin]) assert(['localhost', '127.0.0.1'].includes(new URL(url).hostname));
const output = process.env.DEVELOPMENT_OUTPUT ?? 'docs/v18-property-developments/evidence';
const viewport = { width: 1440, height: 900, deviceScaleFactor: 1 };
await mkdir(output, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, pipe: true, protocolTimeout: 120_000,
  args: ['--enable-unsafe-swiftshader', '--no-first-run'],
});
const errors = [];
const screenshot = (page, label) => page.screenshot({ path: join(output, `${side}-${label}.jpg`), quality: 89 });
const wait = (page, predicate, ...args) => page.waitForFunction(predicate, { polling: 100, timeout: 90_000 }, ...args);
const frame = page => page.evaluate(() => new Promise(resolve => {
  const stop = window.__graphicsAudit.observeRender(() => { stop(); resolve(); });
}));

async function pictureCamera(page, eye, aim) {
  await page.evaluate((position, target) => window.__graphicsAudit.camera(position, target, true), eye, aim);
  await frame(page);
  await frame(page);
}

async function visit(page, target = origin, motion = 'reduce') {
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport(viewport);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: motion }]);
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('monopoly-graphics-quality', 'balanced');
    localStorage.setItem('monopoly-audio-muted', 'true');
    let seed = 10425058;
    Math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  });
  await page.setRequestInterception(true);
  page.on('request', request => {
    if (request.url().startsWith('https://fonts.googleapis.com/')) {
      void request.respond({ contentType: 'text/css', body: '' });
    } else {
      void request.continue();
    }
  });
  await page.goto(`${target}/?soloTest&graphicsAudit#solo`, { waitUntil: 'domcontentloaded' });
  await wait(page, () => window.__soloTest && window.__graphicsAudit?.islands().islands.every(island => island.statueDraws > 0) &&
    window.__centralCityAudit?.ready && window.__phase2Environment?.ready && document.querySelector('.monopoly-app:not([inert])'));
  await frame(page);
}

const percentile = (values, p) => [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) * p)];

async function measure(page, label, repeats = 3, duration = 2600) {
  const runs = [];
  let environment;
  for (let run = 0; run < repeats; run++) {
    await pause(650);
    await page.evaluate(() => window.__graphicsAudit.start());
    await pause(duration);
    const { samples, metadata } = await page.evaluate(() => window.__graphicsAudit.stop());
    const frames = samples.slice(1);
    assert(frames.length >= 12, `${label} needs at least 12 renderer samples`);
    const measure = (field, fraction = .5) => percentile(frames.map(sample => sample[field]).filter(Number.isFinite), fraction) ?? null;
    runs.push({ frames: frames.length, calls: measure('calls'), triangles: measure('triangles'),
      medianFrameMs: measure('frameMs'), p95FrameMs: measure('frameMs', .95),
      medianRenderCpuMs: measure('renderCpuMs'), medianGpuMs: measure('gpuMs') });
    console.log(side, label, run + 1, runs.at(-1));
    const { renderer, quality, drawingBuffer } = metadata;
    environment = { renderer, quality, drawingBuffer };
  }
  return { ...environment, runs };
}

const districts = {
  brown: ['Brown', 'Orchard villas', '#be8b62'],
  light_blue: ['Light Blue', 'Lakeside residences', '#86cfe9'],
  pink: ['Pink', 'Sakura mansions', '#ec98bc'],
  orange: ['Orange', 'Merchant estates', '#efa875'],
  red: ['Red', 'Noble fortresses', '#ed8286'],
  yellow: ['Yellow', 'Golden civic residences', '#f3d46f'],
  green: ['Green', 'Enchanted garden estates', '#96cca7'],
  dark_blue: ['Dark Blue', 'Royal palaces', '#8caafa'],
};
const arcadeLabels = ['Land', 'House', 'Apartment', 'Hotel'];
const classicLabels = ['1 house', '2 houses', '3 houses', '4 houses', 'Hotel'];
const webp = /^data:image\/webp;base64,/;

async function gallery(title, labels, pictures, filename) {
  const page = await browser.newPage();
  try {
    await page.setViewport(viewport);
    const cells = labels.map(label => `<b class="stage">${label}</b>`).join('');
    const rows = Object.entries(districts).map(([district, [name, architecture, accent]]) => {
      const images = pictures.filter(picture => picture.district === district).sort((a, b) => a.level - b.level);
      assert.equal(images.length, labels.length);
      return `<div class="district" style="--accent:${accent}"><b>${name}</b><small>${architecture}</small></div>` +
        images.map(picture => `<figure><img src="${picture.image}" alt=""></figure>`).join('');
    }).join('');
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
      * { box-sizing: border-box }
      body { background:#151c37; color:#ffeed1; margin:0; padding:30px 38px; font:18px Georgia,serif }
      h1 { margin:3px 0 20px; font-size:36px; font-weight:normal; color:#ffdda0 }
      main { display:grid; grid-template-columns:146px repeat(${labels.length},1fr); gap:9px; align-items:stretch }
      .stage { text-align:center; padding:8px; border-bottom:1px solid #997447; color:#ffdda0 }
      .district { border-inline-start:4px solid var(--accent); border-radius:3px; background:#222c4c;
                  display:flex; flex-direction:column; justify-content:center; gap:5px; padding:12px }
      .district b { color:var(--accent); font-size:21px }
      small { color:#ede0c9; line-height:1.23; font:13px system-ui,sans-serif }
      figure { background:radial-gradient(ellipse at 50% 47%,#4a577a,#28314e 77%); border:1px solid #65729366;
               border-radius:7px; margin:0; height:${labels.length === 5 ? 142 : 185}px; text-align:center }
      img { width:100%; height:100%; display:block; object-fit:contain }
    </style><h1>${title}</h1><main><span></span>${cells}${rows}</main>`, { waitUntil: 'load' });
    await page.evaluate(() => Promise.all([...document.images].map(image => image.decode())));
    await page.screenshot({ path: join(output, filename), fullPage: true, quality: 94 });
  } finally {
    await page.close();
  }
}

async function previews() {
  const page = await browser.newPage();
  await visit(page);
  const pictures = await page.evaluate(() => window.__graphicsAudit.districtPreviews());
  const classic = await page.evaluate(() => window.__graphicsAudit.districtPreviews('classic'));
  assert.equal(pictures.length, 32);
  assert.equal(classic.length, 40);
  const assetPath = 'public/assets/royal-developments';
  for (const { district, level, image, ownerMask } of pictures) {
    assert.match(image, webp);
    assert.match(ownerMask, webp);
    await writeFile(join(assetPath, `${district}-${level}.webp`), Buffer.from(image.replace(webp, ''), 'base64'));
    await writeFile(join(assetPath, `${district}-${level}-owner.webp`), Buffer.from(ownerMask.replace(webp, ''), 'base64'));
  }
  await page.close();

  const baseline = await Promise.all(pictures.map(async ({ district, level }) => {
    const response = await fetch(`${baselineOrigin}/assets/royal-developments/${district}-${level}.webp`);
    assert(response.ok, `Baseline preview missing for ${district}, stage ${level}`);
    const image = 'data:image/webp;base64,' + Buffer.from(await response.arrayBuffer()).toString('base64');
    return { district, level, image };
  }));
  await gallery('V18 · Arcade property development', arcadeLabels, baseline, 'arcade-before-gallery.jpg');
  await gallery('V18.1 · Arcade property development', arcadeLabels, pictures, 'arcade-after-gallery.jpg');
  await gallery('V18.1 · Classic property development', classicLabels, classic, 'classic-gallery.jpg');
}

async function benchmark() {
  const samples = [];
  for (const build of ['before', 'after', 'after', 'before', 'before', 'after']) {
    const page = await browser.newPage();
    try {
      await visit(page, build === 'before' ? baselineOrigin : origin);
      await page.evaluate(() => window.__soloTest.fixture('arcade-gallery'));
      await wait(page, () => window.__graphicsAudit.arcade().buildings.length === 4);
      await pictureCamera(page, [0, 24.5, 34.4], [0, -2.05, .98]);
      await pause(1200);
      samples.push({ build, ...await measure(page, build, 1, 4700) });
    } finally {
      await page.close();
    }
  }
  assert.deepEqual(errors, []);
  await writeFile(join(output, 'paired-performance.json'), JSON.stringify({ viewport, sampleMs: 4700, samples }, null, 2) + '\n');
}

async function soloConstruction() {
  const page = await browser.newPage();
  await visit(page, origin, 'no-preference');
  await page.evaluate(() => window.__soloTest.fixture('arcade-evolution'));
  const state = () => page.evaluate(() => window.__soloTest.state());
  const plot = level => wait(page, stage => window.__graphicsAudit.arcade().buildings.some(model =>
    model.spaceId === 6 && model.level === stage && model.ownerId === 0 && model.color === '#f59e0b'), level);
  const roll = async (a, b, phase, tile = 6) => {
    await wait(page, () => document.querySelector('.monopoly-app:not([inert]) .fantasy-roll:enabled'));
    await page.evaluate((first, second) => {
      const previous = Math.random;
      const faces = [(first - .75) / 6, (second - .75) / 6];
      try {
        Math.random = () => faces.shift() ?? previous();
        document.querySelector('.fantasy-roll').click();
      } finally { Math.random = previous; }
    }, a, b);
    await wait(page, target => window.__soloTest.state().turnPhase === target, phase);
    const game = await state();
    assert.equal(game.players[game.currentPlayerIndex].position, tile);
  };
  const endTurn = () => page.evaluate(() => {
    const button = [...document.querySelectorAll('.action-tray button')].find(item => item.textContent.trim() === 'End Turn');
    if (!button || button.disabled) throw new Error('Expected an available End Turn action');
    button.click();
  });
  const showEvolution = async () => {
    await page.select('select[aria-label="Inspect a board space"]', '6');
    await page.waitForSelector('.deed-evolution', { visible: true });
    await page.click('.deed-evolution');
    await page.waitForSelector('.evolution-footer .is-primary:enabled', { visible: true });
  };

  await roll(3, 3, 'LANDED_ACTION');
  await showEvolution();
  await page.click('.evolution-footer .is-primary');
  await plot(0);
  assert.equal((await state()).players[0].money, 1400);
  await page.evaluate(() => window.__soloTest.setSpeed(1));
  await page.waitForSelector('.evolution-footer .is-primary:enabled', { visible: true });

  const houseAnimation = await page.evaluate(() => new Promise((resolve, reject) => {
    const audit = window.__graphicsAudit;
    const frames = [];
    const stop = audit.observeRender(() => {
      const { buildings, construction } = audit.arcade();
      const house = buildings.find(model => model.spaceId === 6 && model.level === 1);
      if (!house) return;
      const active = construction.some(event => event.spaceId === 6 && event.level === 1);
      frames.push({ active, scale: house.scale[1] });
      if (!active && house.scale[1] > .999) {
        stop();
        clearTimeout(timer);
        resolve(frames);
      }
    });
    const timer = setTimeout(() => { stop(); reject(new Error('House construction did not settle')); }, 8000);
    document.querySelector('.evolution-footer .is-primary:enabled').click();
  }));
  assert(houseAnimation.some(sample => sample.active && sample.scale < .95), 'House has a submitted construction frame');
  await plot(1);

  for (const stage of [2, 3]) {
    await page.click('[aria-label="Close property evolution"]');
    await wait(page, () => !document.querySelector('.property-evolution'));
    await endTurn();
    if (stage === 3) for (const seat of [1, 2, 3]) {
      await wait(page, expected => window.__soloTest.state().currentPlayerIndex === expected, seat);
      await roll(1, 2, 'END_TURN', 10);
      await endTurn();
    }
    await wait(page, () => window.__soloTest.state().currentPlayerIndex === 0 && window.__soloTest.state().turnPhase === 'PRE_ROLL');
    await page.evaluate(() => window.__soloTest.prepareArcadeVisit(6));
    await roll(1, 2, 'END_TURN');
    await showEvolution();
    await page.click('.evolution-footer .is-primary');
    await plot(stage);
  }
  const result = await state();
  const purchases = result.activity.filter(event => event.kind === 'upgrade').map(({ level, amount }) => ({ level, amount }));
  assert.deepEqual(purchases, [{ level: 1, amount: 50 }, { level: 2, amount: 100 }, { level: 3, amount: 150 }]);
  assert.equal(result.players[0].money, 1100);
  assert.equal(result.properties[6].developmentLevel, 3);
  assert.deepEqual(errors, []);
  await writeFile(join(output, 'solo-construction.json'), JSON.stringify({ purchases, balance: 1100, houseAnimation }, null, 2) + '\n');
  console.log('Solo rendered Land through Hotel, including the live House construction');
}

async function captures() {
  const page = await browser.newPage();
  await visit(page);
  await page.evaluate(() => window.__soloTest.fixture('arcade-gallery'));
  await wait(page, () => window.__graphicsAudit.arcade().buildings.length === 4);
  const arcade = await page.evaluate(() => window.__graphicsAudit.arcade());
  await page.select('select[aria-label="Inspect a board space"]', '37');
  await page.waitForSelector('.deed-evolution');
  await page.click('.deed-evolution');
  await wait(page, () => {
    const images = [...document.querySelectorAll('.evolution-stages img')];
    return images.length === 4 && images.every(image => image.naturalWidth > 0);
  });
  if (side === 'after') {
    assert(await page.evaluate(async () => {
      const evolution = document.querySelector('.property-evolution');
      const color = window.__soloTest.state().players.find(player => player.id === 3).color;
      if (evolution.style.getPropertyValue('--development-owner') !== color) return false;
      const masks = [...evolution.querySelectorAll('.evolution-stage-art')].map(element =>
        getComputedStyle(element, '::after').maskImage.match(/^url\("(.+)"\)$/)?.[1]);
      return (await Promise.all(masks.map(async url => {
        if (!url) return false;
        const response = await fetch(url);
        return response.ok && response.headers.get('Content-Type')?.includes('image/webp');
      }))).every(Boolean);
    }), 'All four rendered preview masks resolve and use the deed owner’s color');
  }
  await screenshot(page, 'property-evolution');
  await page.click('[aria-label="Close property evolution"]');
  await page.mouse.move(6, 6);
  await wait(page, () => !document.querySelector('.property-evolution'));
  const hideHud = () => page.addStyleTag({ content: '.monopoly-app > :not(.world-layer):not(.world-vignette) { visibility: hidden !important }' });
  const hiddenHud = await hideHud();
  await frame(page);
  await screenshot(page, 'board');

  const shots = [
    { id: 16, name: 'house', eye: [-3.7, 3.2, 2.0], aim: [.10, .54, .02] },
    { id: 26, name: 'apartment', eye: [1.6, 3.2, -3.8], aim: [.0, .65, -.05] },
    { id: 37, name: 'hotel', eye: [3.9, 3.6, -1.7], aim: [-.10, .74, -.02] },
  ];
  for (const { id, name, eye, aim } of shots) {
    const { position } = arcade.buildings.find(model => model.spaceId === id);
    const offset = (vector, origin) => vector.map((value, i) => value + origin[i]);
    await pictureCamera(page, offset(eye, position), offset(aim, position));
    await screenshot(page, name);
  }
  await pictureCamera(page, [0, 24.5, 34.4], [0, -2.05, .98]);
  const performance = await measure(page, 'arcade-gallery');

  await page.evaluate(() => window.__soloTest.fixture('hotel'));
  await wait(page, () => window.__graphicsAudit.actors().buildings.every(plot => plot.models === 4) &&
    window.__graphicsAudit.actors().buildings.length === 2);
  const classic = await page.evaluate(() => window.__graphicsAudit.actors().buildings);
  await pictureCamera(page, [6.85, 5.6, 14.5], [5.4, .64, 8.55]);
  await screenshot(page, 'classic-four-houses');
  await hiddenHud.evaluate(style => style.remove());
  const build = 'button[title="Build on this property"]';
  await page.waitForSelector(build, { visible: true });
  await page.click(build);
  await wait(page, () => window.__graphicsAudit.actors().buildings.some(plot => plot.spaceId === 1 && plot.level === 5 && plot.models === 1));
  await page.mouse.move(6, 6);
  await hideHud();
  await frame(page);
  await screenshot(page, 'classic-hotel');

  assert.deepEqual(errors, []);
  await writeFile(join(output, `${side}-measurements.json`), JSON.stringify({ viewport, arcade, classic, performance }, null, 2) + '\n');
}

try {
  if (side === 'previews') await previews();
  else if (side === 'benchmark') await benchmark();
  else if (side === 'solo') await soloConstruction();
  else await captures();
} finally {
  await browser.close();
}
