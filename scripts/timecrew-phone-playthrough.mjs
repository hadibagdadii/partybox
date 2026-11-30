#!/usr/bin/env node
/**
 * Plays a full Time Repair Crew game on the real phone UI at 375×812 against bots, in the
 * installed Chrome, and screenshots each phone screen the first time it shows up. Exits 1 if a
 * required screen never appeared or the page logged an error.
 *
 *   pnpm dev   # or any dev server with bots; set --url to its web origin
 *   node scripts/timecrew-phone-playthrough.mjs [--url http://localhost:5173] [--bots 4]
 *     [--mode solo|crew] [--out .claude/t5-screenshots] [--minutes 25] [--headed]
 *
 * Only for local dev servers: it uses the host's dev buttons (Add bot, Start).
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const base = arg('url', 'http://localhost:5173');
const bots = Number(arg('bots', '4'));
const crew = /^crews?$/.test(arg('mode', 'solo'));
const run = `${crew ? 'crew' : 'solo'}-${bots + 1}p`;
const out = join(arg('out', '.claude/t5-screenshots'), run);
const headed = process.argv.includes('--headed');
const chrome =
  process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(out, { recursive: true });

/** Screens every run must show; crew runs add their own. */
const REQUIRED = [
  'roll',
  'waiting',
  'write',
  'write-typed',
  'votesInProgress',
  'results',
  'repair',
  'audit',
  'over',
  // The gallery needs 9 entrants; crews of 2 to 4 never get there with 20 players.
  !crew && bots + 1 >= 9 ? 'vote-gallery' : 'vote-matchup',
  ...(crew ? ['crew-strip', 'crewPick', 'crew-roller-roll'] : []),
];

const log = (...a) => console.log(`[${run}]`, ...a);
const browser = await puppeteer.launch({ executablePath: chrome, headless: !headed });
const shots = new Set();
const errors = [];

const clickWhere = (page, fn, ...args) => page.evaluate(fn, ...args);
const clickText = (page, text, exact = false) =>
  clickWhere(
    page,
    (t, ex) => {
      const b = [...document.querySelectorAll('button, [role=radio]')].find((x) =>
        ex ? x.textContent.trim() === t : x.textContent.trim().startsWith(t),
      );
      if (!b || b.disabled) return false;
      b.click();
      return true;
    },
    text,
    exact,
  );

try {
  // ---- TV: a Time Repair Crew room, 8 rounds, the chosen mode ----
  const tv = await browser.newPage();
  await tv.setViewport({ width: 1280, height: 720 });
  await tv.goto(`${base}/host`, { waitUntil: 'networkidle0' });
  await clickText(tv, 'Create room');
  await sleep(600);
  await clickText(tv, 'Time Repair Crew');
  await sleep(500);
  await clickText(tv, '8', true);
  if (crew) await clickText(tv, 'Crews', true);
  await sleep(300);
  const code = await tv.evaluate(() => document.body.innerText.match(/play\?code=([A-Z]{4})/)?.[1]);
  if (!code) throw new Error('no room code on the TV');
  log('room', code);

  // ---- Phone: join first, so this player is the VIP ----
  const phone = await browser.newPage();
  await phone.emulate({
    viewport: { width: 375, height: 812, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  });
  phone.on('pageerror', (e) => errors.push(e.message));
  phone.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 400));
  });
  await phone.goto(`${base}/play?code=${code}`, { waitUntil: 'networkidle0' });
  await phone.type('input', 'Hadi');
  await phone.keyboard.press('Enter');
  await sleep(800);

  for (let i = 0; i < bots; i++) {
    await clickText(tv, 'Add bot');
    await sleep(150);
  }
  await sleep(400);
  if (crew) await clickText(tv, 'Crews', true);
  await clickText(tv, 'Start');
  await sleep(1500);

  const shot = async (name, force = false) => {
    if (shots.has(name) && !force) return;
    shots.add(name);
    const file = join(out, `${name}.png`);
    await phone.screenshot({ path: file });
    log('shot', name);
  };

  /** What the loop needs, read from the phone's DOM. */
  const read = () =>
    phone.evaluate(() => {
      const root = document.querySelector('[data-screen]');
      const visible = (b) => !b.disabled && b.offsetParent !== null;
      const label = (b) => b.getAttribute('aria-label') ?? b.textContent.trim();
      return {
        screen: root?.getAttribute('data-screen') ?? null,
        text: root?.innerText ?? '',
        buttons: [...document.querySelectorAll('[data-screen] button')].filter(visible).map(label),
        votable: [...document.querySelectorAll('[data-screen] button[aria-pressed=false]')].length,
        duel: /You vs |\bvs\b/.test(root?.querySelector(':scope > p')?.textContent ?? ''),
      };
    });

  /**
   * Clicks the first visible, enabled button inside the screen matching `test(label, extra)`.
   * `test` runs in the page, so it must not close over anything: pass values as `extra`.
   */
  const press = (test, extra = null) =>
    phone.evaluate(
      (src, x0) => {
        const test = new Function('l', 'x', `return (${src})(l, x)`);
        const match = (l) => test(l, x0);
        const b = [...document.querySelectorAll('[data-screen] button')].find(
          (x) =>
            !x.disabled &&
            x.offsetParent !== null &&
            match(x.getAttribute('aria-label') ?? x.textContent.trim()),
        );
        b?.click();
        return !!b;
      },
      test.toString(),
      extra,
    );
  const pressDock = () =>
    phone.evaluate(() => {
      const b = [...document.querySelectorAll('[data-testid=dock] button')].find(
        (x) => !x.disabled,
      );
      b?.click();
      return !!b;
    });

  /** Drags the first Timeline Sort row two places down with real touch events. */
  const touchDrag = async () => {
    const box = await phone.evaluate(() => {
      const h = document.querySelector('[data-testid=sort-handle]')?.getBoundingClientRect();
      const row = document.querySelector('[data-testid=sort-row]')?.getBoundingClientRect();
      return h && row
        ? { x: h.x + h.width / 2, y: h.y + h.height / 2, step: row.height + 8 }
        : null;
    });
    if (!box) return;
    await phone.touchscreen.touchStart(box.x, box.y);
    for (let i = 1; i <= 6; i++) {
      await phone.touchscreen.touchMove(box.x, box.y + (box.step * 2.2 * i) / 6);
      await sleep(30);
    }
    await shot('sort-dragging');
    await phone.touchscreen.touchEnd();
    await sleep(300);
    await shot('sort-dragged');
  };

  let lastScreen = null;
  let shopTurns = 0;
  const deadline = Date.now() + Number(arg('minutes', '25')) * 60_000;
  while (Date.now() < deadline) {
    await sleep(400);
    const s = await read();
    if (!s.screen) continue;
    if (s.screen !== lastScreen) log('screen', s.screen);
    lastScreen = s.screen;

    if (crew && s.text.includes('Your crew:')) await shot('crew-strip');
    if (s.duel) await shot(`duel-${s.screen}`);

    switch (s.screen) {
      case 'roll':
        await shot('roll');
        if (crew && s.text.includes('You roll for your crew')) await shot('crew-roller-roll');
        await press((l) => l === 'Tap to roll');
        await sleep(250);
        await shot('roll-tumble');
        break;
      case 'boost':
        await shot('boost');
        if (!(await press((l) => /Rewind|Fast Forward/.test(l)))) await pressDock();
        break;
      case 'fork':
        await shot('fork');
        await press(() => true);
        break;
      case 'shop':
        await shot('shop');
        if (shopTurns++ % 2 === 0) await press(() => true);
        else await pressDock();
        break;
      case 'challenge':
        await shot('challenge');
        await press(() => true);
        break;
      case 'repair': {
        await shot('repair');
        const item = await press((l) => /Freeze|Pickpocket|Butterfly|Double/.test(l));
        if (item) {
          await sleep(300);
          await shot('repair-target');
          await press(() => true);
        } else {
          await pressDock();
        }
        break;
      }
      case 'write':
        await shot(s.duel ? 'duel-write' : 'write');
        await phone.focus('textarea');
        await phone.keyboard.type('A goat in a top hat, filing taxes', { delay: 8 });
        await shot('write-typed');
        await pressDock();
        break;
      case 'crewPick':
        await shot('crewPick');
        await press(() => true);
        break;
      case 'vote': {
        const gallery = s.text.includes('Hand out your stars');
        await shot(gallery ? 'vote-gallery' : 'vote-matchup');
        if (s.text.includes('Yours') || s.text.includes("Your crew's"))
          await shot('vote-own-marked');
        for (let i = 0; i < 3; i++) await press((l) => /^Give a star|^Vote for/.test(l));
        await sleep(200);
        await shot(gallery ? 'vote-gallery-starred' : 'vote-matchup-picked');
        await pressDock();
        break;
      }
      case 'fakePick':
        await shot('fakePick');
        await press(() => true);
        break;
      case 'sort':
        await shot('sort');
        await touchDrag();
        await pressDock();
        break;
      case 'estimate':
        await shot('estimate');
        for (const k of ['1', '2', '.', '5']) await press((l, key) => l === key, k);
        await shot('estimate-typed');
        await pressDock();
        break;
      case 'remix':
        await shot('remix');
        await press(() => true);
        break;
      case 'hunt':
        await shot('hunt');
        await press(() => true);
        break;
      case 'votesInProgress':
      case 'results':
      case 'audit':
      case 'waiting':
        await sleep(600);
        await shot(s.screen);
        if (s.screen === 'audit') await shot(`audit-${s.text.match(/more/) ? 'mid' : 'end'}`);
        break;
      case 'over':
        await sleep(1500);
        await shot('over');
        break;
    }
    if (s.screen === 'over') break;
  }

  const missing = REQUIRED.filter((r) => !shots.has(r));
  log('screens:', [...shots].sort().join(', '));
  if (errors.length) log('page errors:', errors.join(' | '));
  if (missing.length) log('MISSING:', missing.join(', '));
  if (missing.length || errors.length) process.exitCode = 1;
} finally {
  await browser.close();
}
