#!/usr/bin/env node
/**
 * Screenshots every moment of the dev Time Repair Crew board gallery (/dev/timecrew-board) in the
 * installed Chrome: mid-motion and settled, at 4, 12 and 20 players. Fails if the page logs an error.
 *
 *   pnpm --filter @partybox/web exec vite --port 5373   # in another terminal
 *   node scripts/timecrew-board-shots.mjs [--url http://localhost:5373] [--size 1920x1080]
 *     [--players 4,12,20] [--out .claude/t4-screenshots] [--reduced]
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const base = arg('url', 'http://localhost:5373');
const [width, height] = arg('size', '1920x1080').split('x').map(Number);
const players = arg('players', '4,12,20').split(',').map(Number);
const reduced = process.argv.includes('--reduced');
const out = join(
  arg('out', '.claude/t4-screenshots'),
  `${width}x${height}${reduced ? '-reduced' : ''}`,
);
const chrome =
  process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(out, { recursive: true });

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
/** How long into the motion the mid shot is taken: focused moments wait for the camera. */
const MID = { fixToken: 1100, anomaly: 1200, freezeRay: 1000, pickpocket: 1000 };

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  defaultViewport: { width, height, deviceScaleFactor: 1 },
  args: ['--no-first-run', '--no-default-browser-check'],
});
const errors = [];
try {
  const page = await browser.newPage();
  page.on('console', (m) => {
    // The gallery needs no game server: socket.io failing to reach one is expected here.
    if (m.type() === 'error' && !m.location()?.url?.includes('/socket.io/')) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${base}/dev/timecrew-board?bare=1${reduced ? '&reduced=1' : ''}`, {
    waitUntil: 'networkidle0',
  });
  await page.waitForFunction(() => !!window.__timecrewBoard);
  await page.evaluate(() => document.fonts.ready);
  let shots = 0;
  for (const n of players) {
    await page.evaluate((x) => window.__timecrewBoard.setPlayers(x), n);
    await sleep(400);
    for (const id of MOMENTS) {
      await page.evaluate((m) => window.__timecrewBoard.replay(m), id);
      if (!reduced) {
        await page.waitForSelector('[data-motion=playing]', { timeout: 10000 });
        await sleep(MID[id] ?? 450);
        await page.screenshot({ path: join(out, `${n}-${id}-mid.png`) });
        shots += 1;
      }
      await page.waitForFunction(
        () =>
          !window.__timecrewBoard.busy() &&
          document.querySelector('[data-motion]')?.getAttribute('data-motion') === 'idle',
        { timeout: 30000, polling: 50 },
      );
      await sleep(reduced ? 100 : 900);
      await page.screenshot({ path: join(out, `${n}-${id}-end.png`) });
      shots += 1;
    }
  }
  console.log(`${shots} screenshots in ${out}`);
} finally {
  await browser.close();
}
if (errors.length) {
  console.error(`Page errors:\n${errors.join('\n')}`);
  process.exit(1);
}
