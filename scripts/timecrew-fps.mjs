#!/usr/bin/env node
/**
 * Frame rate of the Time Repair Crew board gallery under CPU throttling, in the installed Chrome.
 *
 *   pnpm --filter @partybox/web exec vite --port 5373   # in another terminal
 *   node scripts/timecrew-fps.mjs [--url http://localhost:5373/dev/timecrew-board?bare=1]
 *     [--players 20] [--throttle 4] [--size 1920x1080] [--headed]
 *
 * Replays every moment and reports, per moment and overall, the average fps, the 5th-percentile
 * fps (from the 95th-percentile frame time), and dropped frames (time beyond one 60 Hz frame).
 */
import puppeteer from 'puppeteer-core';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const url = arg('url', 'http://localhost:5373/dev/timecrew-board?bare=1');
const players = Number(arg('players', '20'));
const throttle = Number(arg('throttle', '4'));
const [width, height] = arg('size', '1920x1080').split('x').map(Number);
const headed = process.argv.includes('--headed');
const chrome =
  process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const MOMENTS = [
  'hopAll',
  'crowd',
  'wormhole',
  'anomaly',
  'chronons',
  'gusCards',
  'paradoxSwap',
  'freezeRay',
  'pickpocket',
  'butterflyNet',
  'doubleDown',
  'shopping',
  'fixToken',
  'fixTokens',
  'payouts',
  'burst',
];
const FRAME = 1000 / 60;

function stats(frames) {
  if (!frames.length) return { fps: 0, p5: 0, dropped: 0, frames: 0 };
  const total = frames.reduce((a, b) => a + b, 0);
  const sorted = [...frames].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? sorted.at(-1);
  const dropped = frames.reduce((n, dt) => n + Math.max(0, Math.round(dt / FRAME) - 1), 0);
  return { fps: (frames.length * 1000) / total, p5: 1000 / p95, dropped, frames: frames.length };
}

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: !headed,
  defaultViewport: { width, height, deviceScaleFactor: 1 },
  args: ['--no-first-run', '--no-default-browser-check'],
});
try {
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => !!window.__timecrewBoard);
  await page.evaluate((n) => window.__timecrewBoard.setPlayers(n), players);
  await new Promise((r) => setTimeout(r, 800));
  const cdp = await page.createCDPSession();
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });

  const rows = [];
  const all = [];
  for (const id of MOMENTS) {
    await page.evaluate((m) => window.__timecrewBoard.replay(m), id);
    // Measure the motion only: from the first step to idle.
    await page.waitForSelector('[data-motion=playing]', { timeout: 15000 });
    await page.evaluate(() => (window.__timecrewFrames = []));
    await page.waitForFunction(
      () =>
        !window.__timecrewBoard.busy() &&
        document.querySelector('[data-motion]')?.getAttribute('data-motion') === 'idle',
      { timeout: 60000, polling: 50 },
    );
    const frames = await page.evaluate(() => {
      const f = window.__timecrewFrames ?? [];
      window.__timecrewFrames = null;
      return f.slice(1);
    });
    all.push(...frames);
    rows.push({ id, ...stats(frames) });
  }

  const pad = (s, n) => String(s).padEnd(n);
  console.log(
    `Chrome ${await browser.version()} · ${headed ? 'headed' : 'headless'} · CPU throttle ${throttle}x · ${width}x${height} · ${players} players\n`,
  );
  console.log(
    `${pad('moment', 14)}${pad('avg fps', 9)}${pad('p5 fps', 8)}${pad('dropped', 9)}frames`,
  );
  for (const r of rows) {
    console.log(
      `${pad(r.id, 14)}${pad(r.fps.toFixed(1), 9)}${pad(r.p5.toFixed(1), 8)}${pad(r.dropped, 9)}${r.frames}`,
    );
  }
  const total = stats(all);
  console.log(
    `\nOverall: ${total.fps.toFixed(1)} fps average, ${total.p5.toFixed(1)} fps at the 5th percentile, ${total.dropped} dropped of ${total.frames} frames.`,
  );
} finally {
  await browser.close();
}
