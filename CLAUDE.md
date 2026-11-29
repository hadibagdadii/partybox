# Partybox

Jackbox-style party game platform. A TV (host screen) shows the shared game; players join on phones with a 4-letter room code. First game: Diwan, a medieval Muslim court reskin of Secret Hitler.

## Stack

- pnpm workspaces monorepo, TypeScript strict everywhere
- apps/server: Node 22 LTS, Express, Socket.IO
- apps/web: React 18 + Vite + Tailwind, routes `/` (landing), `/host` (TV), `/play` (phone)
- packages/shared: socket event types and zod schemas shared by client and server
- packages/games/diwan: pure rules engine, no I/O, no sockets, no Date.now, no Math.random
- Tests: vitest. Lint: eslint + prettier.

## Architecture rules

- Server is authoritative. Clients send intents; the server validates and broadcasts state.
- Game engines are pure reducers: `reduce(state, action, rng) -> { state, events }`. Randomness comes from an injected seeded RNG so games are replayable in tests.
- Never send full game state to any client. Every broadcast goes through a view projection:
  - `getHostView(state)` contains only public information. It must never include roles, deck order, or hands.
  - `getPlayerView(state, playerId)` adds only what that player is allowed to know.
- Every game implements the `GameModule` interface in packages/shared so new games plug into the same room system.
- Validate every incoming socket payload with zod. Reject actions from the wrong player or wrong phase with a typed error, never by crashing.
- Rooms live in memory (Map) with a 2 hour idle TTL. Keep storage behind an interface so Redis can replace it later.

## Diwan theme

All player-facing strings come from packages/games/diwan/src/theme.ts. Never hardcode team, role, or decree names in components or engine logic. Engine uses neutral ids: `loyal`, `rebel`, `usurper`, `ameer`, `wazir`.

## Cambio

- The rules live in packages/games/cambio/RULES.md, including its Engine notes for cases the spec leaves open. The engine and tests must match it; change RULES.md first when a rule changes.
- All player-facing strings (card and power names, log sentences, errors, option labels) come from packages/games/cambio/src/theme.ts.
- The engine follows the same purity rules as Diwan: pure reducer, injected Rng, no I/O, no Date or Math.random, views as the only way state reaches clients. Card ids are opaque and must never reveal a face.

## Time Repair Crew

- Board game for 3-20 players, game id `timecrew`. The rules live in packages/games/timecrew/DESIGN.md, including its Engine notes. The engine and tests must match it; change DESIGN.md first when a rule changes.
- All player-facing strings come from packages/games/timecrew/src/theme.ts; prompts are data files in src/prompts/.
- The engine follows the same purity rules as Diwan: pure reducer, injected Rng, no I/O, no Date or Math.random, views as the only way state reaches clients. Timers are engine state advanced by the room's `tick` actions.
- Mini games implement `MissionModule` (src/missions/types.ts). Host views never show authorship, correct answers, or private choices before their reveal.
- Registered behind `ENABLE_TIMECREW` (always on in dev). The web app imports `@partybox/timecrew/client` only: the package root holds prompt answers.

## Animation and visual skill routing

Before any animation, UI, or visual asset task, pick the most applicable skill, load it, and state in one line which skill you picked and why.

Not installed: `animate`, `improve-animations`, `claude-animation-skills`, `claude-animate-skills`. Where a line below lists a fallback, the fallback applies.

- UI, menus, HUD, modals, tooltips, DOM or CSS game elements: `animate` (lightest tool, transform/opacity only, easing, reduced motion). Fallback: `web-animation-design` plus `make-interfaces-feel-better`.
- Reviewing existing motion code, or any report of low frame rates or jank: `improve-animations` first, to produce a prioritized plan before editing. Fallback: the audit-suite `audit-as-perf-eng` and `audit-as-frontend-eng` lenses.
- 3D low-poly or voxel prototypes, animated explainers, map routes, trailers, or cutscenes: `claude-animation-skills` and `claude-animate-skills` (no fallback listed, so use standard practice and say so).
- New visual direction or layout for a screen: `frontend-design`.
- If none apply (pure state logic, physics loops, sprite math, shaders), proceed with standard practice and say so. No element may start invisible at opacity 0, and every animation respects prefers-reduced-motion.

Also available, by job (all `hzblj-skills:`):

- Motion: `ui-motion`, `css-animations`.
- Press, hover and focus states: `ui-interactions`.
- Radius, shadows and hit areas: `ui-surfaces`.
- Text: `ui-typography`.
- Re-renders: `performance`. Types: `type-safety`.
- Finishing pass on a component: `/polish`.
- Hard motion problems: the `animation-specialist` agent.

The web app already uses the Motion library (`motion`, formerly framer-motion) for card and board motion. Keep it. Don't adopt GSAP or rewrite existing Motion code because a skill or agent prefers another tool.

SpriteCook can generate game art but uses paid credits: only use it after asking me.

## License

Diwan adapts Secret Hitler (Max Temkin, Mike Boxleiter, Tommy Maranges, Mackenzie Schubert), licensed CC BY-NC-SA 4.0. Diwan must stay free, show attribution on the About screen, and ship under the same license (packages/games/diwan/LICENSE). Use only original art.

## Working agreement

- Plan before coding; list files you'll touch.
- Write or update tests with every engine change. Run `pnpm test` and `pnpm typecheck` before saying a task is done.
- Never pipe test, typecheck, lint or build output in a way that hides the exit code (`pnpm test | tail` reports tail's status): use `set -o pipefail` or check the exit status.
- Never commit or push after a failing run.
- Small commits with clear messages.
- Any dependency change (adding, removing, or editing a version range in any package.json) must commit the regenerated pnpm-lock.yaml in the same commit. Never hand-edit a version range without re-running `pnpm install`. Before pushing, run `pnpm verify:lockfile` and `docker build .`; Render installs with `--frozen-lockfile` and fails on any mismatch.
- Phones are the primary player device: design player UI mobile-first, large tap targets, works in portrait.
