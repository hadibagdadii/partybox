/**
 * Time Repair Crew design tokens: a retro-futurist time agency, separate from Diwan's court and
 * Cambio's card table. Colors, type, pawns, and the board motion system's timing all live here.
 */
import type { Era, SpaceType } from '@partybox/timecrew/client';

/** Agency chrome: the console the board sits in. */
export const colors = {
  /** Console teal, center to edge. */
  console: '#0c2a33',
  consoleDeep: '#071b21',
  /** Bakelite panels and the track bed. */
  panel: '#173f4a',
  panelEdge: '#2a5c68',
  /** Warm paper text. */
  paper: '#fff4de',
  paperDim: '#c9d8d2',
  /** Signal orange: the anomaly, alerts, the one thing to look at. */
  signal: '#ff7a3d',
  signalDeep: '#c94a14',
  /** Mint chrome: track lines and accents. */
  mint: '#9fe6d4',
  /** Fix Token brass. */
  brass: '#f2c14e',
  brassDeep: '#a77a12',
  /** Dark ink for marks on light fills. */
  ink: '#10222a',
  /** Reduced-motion highlight ring. */
  glow: '#fff27a',
  gain: '#8ff0a4',
  loss: '#ff8a8a',
} as const;

export interface EraPalette {
  /** Panel sky, top to horizon. */
  sky: string;
  skyLow: string;
  /** Ground and landmark mass. */
  ground: string;
  /** Landmark detail. */
  accent: string;
  /** Lines and landmark details. */
  ink: string;
  /** Space tiles in this era. */
  tile: string;
}

export const eraPalettes: Record<Era, EraPalette> = {
  dinosaur: {
    sky: '#2f5d3a',
    skyLow: '#7c9a3a',
    ground: '#1d3b22',
    accent: '#ff6a2a',
    ink: '#e9f5c9',
    tile: '#22472a',
  },
  egypt: {
    sky: '#d98a3a',
    skyLow: '#f2c46b',
    ground: '#a8612a',
    accent: '#3a2a6b',
    ink: '#2a1708',
    tile: '#5e3312',
  },
  baghdad: {
    sky: '#1d3f7a',
    skyLow: '#3f78b8',
    ground: '#132a52',
    accent: '#e8b84a',
    ink: '#f3e7c4',
    tile: '#183766',
  },
  medieval: {
    sky: '#5b6b8a',
    skyLow: '#98a8b8',
    ground: '#3a4458',
    accent: '#b8323a',
    ink: '#f1eee6',
    tile: '#3d475c',
  },
  wildwest: {
    sky: '#b8452a',
    skyLow: '#f08a4a',
    ground: '#6b2a18',
    accent: '#2f6b4a',
    ink: '#ffe8cc',
    tile: '#6e2c18',
  },
  future: {
    sky: '#1a0f3a',
    skyLow: '#4a1f7a',
    ground: '#0e0824',
    accent: '#3af0e0',
    ink: '#f0e8ff',
    tile: '#22144a',
  },
};

/** Space type marks on the tiles. */
export const spaceColors: Record<SpaceType, string> = {
  chronon: '#f2c14e',
  glitch: '#ff5a6a',
  wormhole: '#b48cff',
  shop: '#5ad0ff',
  paradox: '#ff9bd2',
  duel: '#ff7a3d',
  gus: '#9fe6d4',
};

export const fonts = {
  /** Agency signage: era names, GUS, big numbers. */
  display: ['Bungee', 'Archivo', 'ui-sans-serif', 'system-ui', 'sans-serif'],
  /** Everything else, with a width axis. */
  text: ['Archivo', 'ui-sans-serif', 'system-ui', 'sans-serif'],
} as const;

export const PAWN_GLYPHS = [
  'star',
  'bolt',
  'moon',
  'heart',
  'drop',
  'sun',
  'triangle',
  'square',
  'diamond',
  'plus',
  'cross',
  'ring',
  'hex',
  'arrow',
  'crown',
  'leaf',
  'flame',
  'bell',
  'key',
  'eye',
] as const;
export type PawnGlyph = (typeof PAWN_GLYPHS)[number];

export interface PawnStyle {
  fill: string;
  /** Glyph color, chosen for contrast on the fill. */
  mark: string;
  glyph: PawnGlyph;
}

const dark = colors.ink;
const light = '#ffffff';

/** 20 colors picked to stay apart; each pawn also has its own glyph so color is never the only cue. */
export const pawnStyles: readonly PawnStyle[] = [
  { fill: '#e6194b', mark: light, glyph: 'star' },
  { fill: '#3cb44b', mark: dark, glyph: 'bolt' },
  { fill: '#ffe119', mark: dark, glyph: 'moon' },
  { fill: '#4363d8', mark: light, glyph: 'heart' },
  { fill: '#f58231', mark: dark, glyph: 'drop' },
  { fill: '#911eb4', mark: light, glyph: 'sun' },
  { fill: '#42d4f4', mark: dark, glyph: 'triangle' },
  { fill: '#f032e6', mark: dark, glyph: 'square' },
  { fill: '#bfef45', mark: dark, glyph: 'diamond' },
  { fill: '#fabed4', mark: dark, glyph: 'plus' },
  { fill: '#469990', mark: light, glyph: 'cross' },
  { fill: '#dcbeff', mark: dark, glyph: 'ring' },
  { fill: '#9a6324', mark: light, glyph: 'hex' },
  { fill: '#fffac8', mark: dark, glyph: 'arrow' },
  { fill: '#800000', mark: light, glyph: 'crown' },
  { fill: '#aaffc3', mark: dark, glyph: 'leaf' },
  { fill: '#808000', mark: light, glyph: 'flame' },
  { fill: '#ffd8b1', mark: dark, glyph: 'bell' },
  { fill: '#000075', mark: light, glyph: 'key' },
  { fill: '#ffffff', mark: dark, glyph: 'eye' },
];

export const pawnStyle = (index: number): PawnStyle =>
  pawnStyles[index % pawnStyles.length] as PawnStyle;

/** Easing curves (web-animation-design): ease-in-out for on-screen moves, ease-out for arrivals. */
export const ease = {
  inOutCubic: [0.645, 0.045, 0.355, 1] as const,
  inOutSine: [0.37, 0, 0.63, 1] as const,
  outQuint: [0.23, 1, 0.32, 1] as const,
  outCubic: [0.215, 0.61, 0.355, 1] as const,
  inCubic: [0.55, 0.055, 0.675, 0.19] as const,
};

/** Base durations in ms. The queue may play steps faster to keep up. */
export const timing = {
  /** One space of a hop. */
  hop: 230,
  /** Settle after the last hop, so the fan lands before the next step. */
  hopSettle: 160,
  warp: 900,
  glitch: 1100,
  float: 950,
  /** Gap between payouts appearing, so a batch reads as a ripple, not a flash. */
  floatStagger: 20,
  tokenFly: 1000,
  item: 900,
  pop: 600,
  /** Camera ease in and out: slow, so the board never lurches. */
  cameraIn: 650,
  cameraOut: 650,
  /** How long a single-focus moment holds while zoomed in. */
  cameraHold: 500,
  /** Max zoom for single-focus moments. */
  cameraMaxZoom: 1.4,
  /** Reduced motion: how long the static highlight ring stays. */
  highlight: 1200,
  /**
   * The queue keeps the backlog behind the current step under this many ms. A whole jump arrives
   * in one broadcast and the engine shows its results for 8 s, so a normal jump plays in full.
   */
  lagBudget: 8000,
  /** Sped-up steps keep at least this long. */
  minStep: 200,
  /** A long step that is told to hurry finishes within this. */
  rushWithin: 500,
} as const;

/** Board geometry ratios; the layout scales them to the screen. */
export const boardShape = {
  /** Side margin, as a share of width: room for the lane connectors. */
  marginX: 0.026,
  marginY: 0.02,
  /** The outer strip of each lane, holding the shortcut spaces, as a share of height. */
  strip: 0.075,
  /** The center band for GUS and the standings, as a share of height. */
  center: 0.25,
  /** Tile size as a share of the pitch. */
  tile: 0.86,
  /** A lone pawn's diameter as a share of the pitch. */
  pawn: 0.6,
} as const;
