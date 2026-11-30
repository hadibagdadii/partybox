#!/usr/bin/env node
/**
 * Plays full bot games on the real TV screen in the installed Chrome (headless) and screenshots
 * the first time each big moment shows up. Fails if the page logs an error.
 *
 *   # a dev server with bots, e.g. the dev-alt-slow-bots launch config
 *   node scripts/tv-playthrough.mjs [--game cambio|diwan|timecrew] [--bots 5]
 *     [--mode single|match (cambio) | solo|crews (timecrew)]
 *     [--size 1920x1080] [--slowmo 1] [--url http://localhost:5273] [--out .claude/c5-screenshots]
 *     [--minutes 12] [--headed] [--fps] [--throttle 4]
 *
 * --fps samples every animation frame on the real TV for the whole game (under --throttle x CPU
 * throttling) and reports the average and 5th-percentile fps, overall and while cards move.
 * Screenshots are skipped in this mode, since capturing one stalls frames.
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
const game = arg('game', 'cambio');
const base = arg('url', 'http://localhost:5273');
const mode = arg('mode', 'single');
const bots = Number(arg('bots', game === 'diwan' ? '6' : '5'));
const [width, height] = arg('size', '1920x1080').split('x').map(Number);
const slowmo = arg('slowmo', null);
const minutes = Number(arg('minutes', '12'));
const headed = process.argv.includes('--headed');
const fps = process.argv.includes('--fps');
const throttle = Number(arg('throttle', '4'));
const FRAME = 1000 / 60;

/** Average fps, 5th-percentile fps (from the 95th-percentile frame time), dropped frames. */
function frameStats(frames) {
  if (!frames.length) return { fps: 0, p5: 0, dropped: 0, frames: 0 };
  const total = frames.reduce((a, b) => a + b, 0);
  const sorted = [...frames].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? sorted.at(-1);
  const dropped = frames.reduce((n, dt) => n + Math.max(0, Math.round(dt / FRAME) - 1), 0);
  return { fps: (frames.length * 1000) / total, p5: 1000 / p95, dropped, frames: frames.length };
}
const tag = `${game}-${bots}bots-${mode}-${width}x${height}`;
const out =
  game === 'timecrew'
    ? join(arg('out', '.claude/t6-screenshots'), `${mode}-${bots}p-${width}x${height}`)
    : join(arg('out', '.claude/c5-screenshots'), game === 'diwan' ? 'diwan' : '');
const chrome =
  process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(out, { recursive: true });

const browser = await puppeteer.launch({ executablePath: chrome, headless: !headed });
const shots = new Set();
const errors = [];
const log = (...a) => console.log(`[${tag}]`, ...a);

try {
  const tv = await browser.newPage();
  await tv.setViewport({ width, height });
  tv.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  tv.on('console', (m) => {
    if (m.type() !== 'error') return;
    // A failed request is reported once below, with its URL.
    if (m.text().startsWith('Failed to load resource')) return;
    errors.push(`console: ${m.text().slice(0, 400)}`);
  });
  tv.on('response', (r) => {
    if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`);
  });
  await tv.goto(`${base}/host${slowmo ? `?slowmo=${slowmo}` : ''}`, { waitUntil: 'networkidle0' });

  const clickText = (text, exact = false) =>
    tv.evaluate(
      (t, ex) => {
        const b = [...document.querySelectorAll('button')].find((x) =>
          ex ? x.textContent.trim() === t : x.textContent.trim().startsWith(t),
        );
        if (!b || b.disabled) return false;
        b.click();
        return true;
      },
      text,
      exact,
    );

  await clickText('Create room');
  await sleep(600);
  await clickText(game === 'diwan' ? 'Diwan' : game === 'timecrew' ? 'Time Repair Crew' : 'Cambio');
  await sleep(300);
  if (mode === 'match') await clickText('Match', true);
  if (game === 'timecrew') {
    await clickText('8', true);
    if (mode === 'crews') await clickText('Crews', true);
    await sleep(300);
  }
  for (let i = 0; i < bots; i++) {
    await clickText('Add bot');
    await sleep(200);
  }
  // Narration (and Cambio's card sounds) only start from a tap.
  const enable = { diwan: 'Enable the herald', timecrew: 'Tap to wake GUS' }[game];
  if (!(await clickText(enable ?? 'Turn on narration and sound')))
    log('no herald enable button found');
  await sleep(300);
  await clickText('Start');
  await sleep(1500);

  if (fps) {
    const cdp = await tv.createCDPSession();
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
    await tv.evaluate(() => {
      const w = /** @type {any} */ (window);
      w.__tvFrames = { all: [], moving: [] };
      let last = performance.now();
      const loop = (t) => {
        const dt = t - last;
        last = t;
        w.__tvFrames.all.push(dt);
        const step = document.querySelector('[data-testid=cambio-tv]')?.getAttribute('data-step');
        const board = document.querySelector('[data-testid=timecrew-board]');
        const stage = document.querySelector('[data-testid=mission-stage]');
        const moving =
          (step && step !== 'idle') ||
          (board && !stage && board.getAttribute('data-motion') === 'playing') ||
          (stage && stage.getAttribute('data-stage') === 'reveal');
        if (moving) w.__tvFrames.moving.push(dt);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
  }

  const shot = async (name, force = false) => {
    if (fps) return;
    if (shots.has(name) && !force) return;
    shots.add(name);
    const file = join(out, `${tag}-${name}.png`);
    await tv.screenshot({ path: file });
    log('shot', file);
  };

  const readCambio = () =>
    tv.evaluate(() => {
      const q = (s) => document.querySelector(s);
      return {
        step: q('[data-testid=cambio-tv]')?.getAttribute('data-step') ?? null,
        drawn: !!q('[data-testid=cambio-tv]')?.getAttribute('data-drawn'),
        peek: !!q('[data-testid=peek-marker]'),
        snap: Number(q('[data-testid=snap-callout]')?.getAttribute('data-chain') ?? 0),
        wrong: !!q('[data-testid=wrong-snap-callout]'),
        banner: q('[data-testid=cambio-banner]')?.getAttribute('data-docked') ?? null,
        reshuffle: !!q('[data-testid=reshuffle-label]'),
        tally: !!q('[data-testid=reveal-tally]'),
        standings: !!q('[data-testid=standings]'),
        over: !!q('[data-testid=standings][data-over]'),
        caption: q('[data-testid=caption]')?.textContent ?? '',
      };
    });

  const readDiwan = () =>
    tv.evaluate(() => ({
      board: !!document.querySelector('[data-testid=track-loyal]'),
      caption: document.querySelector('[data-testid=caption]')?.textContent ?? '',
      votes: !!document.querySelector('[data-testid=vote-cards]'),
      night: !!document.querySelector('[data-testid=night-scene]'),
      over: !!document.querySelector('[data-testid=role-card]'),
    }));

  const readTimecrew = () =>
    tv.evaluate(() => {
      const q = (s) => document.querySelector(s);
      const stage = q('[data-testid=mission-stage]');
      return {
        board: !!q('[data-testid=timecrew-board]') && !stage,
        mission: stage?.getAttribute('data-mission') ?? null,
        stage: stage?.getAttribute('data-stage') ?? null,
        phase: stage?.getAttribute('data-phase') ?? null,
        round: stage?.getAttribute('data-round') ?? null,
        authors: !!q('[data-author]'),
        truth: !!q('[data-truth]'),
        stamps: document.querySelectorAll('[data-stamp]').length,
        awards: [...document.querySelectorAll('[data-award][data-shown]')].map((a) =>
          a.getAttribute('data-award'),
        ),
        director: !!q('[data-director]'),
        motion: q('[data-testid=timecrew-board]')?.getAttribute('data-motion') ?? null,
        caption: q('[data-testid=caption]')?.textContent ?? '',
      };
    });

  /** Time Repair Crew: what each run must have shown. */
  const trcSeen = new Set();
  const BRAIN = ['timelineSort', 'estimate', 'realOrRemix', 'anachronismHunt'];

  const started = Date.now();
  const deadline = started + minutes * 60_000;
  let overAt = null;
  while (Date.now() < deadline) {
    await sleep(120);
    if (game === 'timecrew') {
      const s = await readTimecrew();
      if (s.board) await shot('board');
      if (s.board && s.caption) await shot('board-caption');
      if (s.mission && s.stage) {
        const where = `r${s.round}-${s.phase === 'duel' || s.phase === 'duelWrite' ? 'duel' : s.mission}`;
        trcSeen.add(s.phase === 'duelWrite' ? 'duelWrite' : `${s.phase}-${s.stage}`);
        if (s.phase === 'duelWrite') await shot(`${where}-writing`);
        else if (s.stage === 'reveal') {
          // Each reveal once it has played out: authors in, the truth stamped, or every stamp down.
          const brain = BRAIN.includes(s.mission);
          const done =
            s.mission === 'realOrRemix'
              ? s.stamps >= 5
              : brain || s.mission === 'fakeHistory'
                ? s.truth && (brain || s.authors)
                : s.authors;
          if (done) {
            await sleep(900);
            await shot(`${where}-reveal`);
            trcSeen.add('reveal');
            if (s.phase === 'duel') trcSeen.add('duel-reveal');
          }
        } else await shot(`${where}-${s.stage}`);
      }
      for (const [i, award] of s.awards.entries()) {
        await shot(`audit-${i + 1}-${award}`);
        trcSeen.add('award');
      }
      if (s.director && !overAt) {
        overAt = Date.now();
        trcSeen.add('ending');
      }
    } else if (game === 'diwan') {
      const s = await readDiwan();
      if (s.night) await shot('night');
      if (s.votes) await shot('votes');
      if (s.board && Date.now() - started > 20_000) await shot('board');
      if (s.caption && s.board) await shot('caption');
      if (s.over && !overAt) overAt = Date.now();
    } else {
      const s = await readCambio();
      if (s.drawn) await shot('drawn-card');
      if (s.step && !['idle', 'quiet', 'deal', 'draw'].includes(s.step))
        await shot(`step-${s.step}`);
      if (s.step === 'deal') await shot('deal');
      if (s.peek) await shot('peek-marker');
      if (s.snap >= 1) await shot('snap');
      if (s.snap >= 2) await shot('snap-chain');
      if (s.wrong) await shot('wrong-snap');
      if (s.banner === 'false') await shot('cambio-banner');
      if (s.banner === 'true') await shot('cambio-docked');
      if (s.reshuffle) await shot('reshuffle');
      if (s.tally) await shot('reveal-count');
      if (s.standings && !s.over) await shot('standings');
      if (s.caption) await shot('caption');
      if (s.over && !overAt) overAt = Date.now();
    }
    if (overAt && Date.now() - overAt > 2500) {
      await shot('game-over');
      break;
    }
  }
  if (!overAt) errors.push(`no game over within ${minutes} minutes`);
  if (game === 'timecrew') {
    const required = ['mission-write', 'reveal', 'award', 'ending'];
    for (const r of required) if (!trcSeen.has(r)) errors.push(`never showed ${r}`);
    log('seen:', [...trcSeen].sort().join(', '));
  }
  if (fps) {
    const f = await tv.evaluate(() => /** @type {any} */ (window).__tvFrames);
    const fmt = (label, st) =>
      `${label}: avg ${st.fps.toFixed(1)} fps · p5 ${st.p5.toFixed(1)} fps · ${st.dropped} dropped of ${st.frames} frames`;
    log(
      `Chrome ${await browser.version()} · ${headed ? 'headed' : 'headless'} · CPU throttle ${throttle}x · ${width}x${height}`,
    );
    log(fmt('whole game', frameStats(f.all)));
    log(
      fmt(
        game === 'timecrew' ? 'while the board moves or a reveal plays' : 'while cards move',
        frameStats(f.moving),
      ),
    );
  } else log('screenshots:', [...shots].join(', '));
} finally {
  await browser.close();
}

if (errors.length) {
  console.error(`[${tag}] FAILED\n${[...new Set(errors)].join('\n')}`);
  process.exit(1);
}
console.log(`[${tag}] ok, no console errors`);
