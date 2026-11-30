/**
 * The Timeline Audit and the ending. Awards arrive one at a time from the engine; each gets a
 * drumroll (the screen's loud effect) before its winners show. Then the closing scene: the machine
 * reboots, the eras flash back one by one, one joke anomaly stays broken, and the new Director is
 * named, with GUS's Director line said once the eras are back.
 */
import { ERAS, theme, type Award, type TimecrewHostView } from '@partybox/timecrew/client';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { AnomalyMark, FixTokenMark } from '../board/art/Tokens';
import { EraBackdrop } from '../board/art/EraBackdrop';
import { colors, ease } from '../tokens';
import { useBeats } from './beats';
import { directorCue } from './gus-lines';
import type { GusHerald } from './herald';
import { BODY } from './layout';
import { displayFont, paperStyle, PawnChip, textFont } from './parts';
import { tvSounds } from './sound';
import { useHadTurn, useLoudEffect } from './spotlight';

const DRUMROLL_MS = 1700;

function AwardCard({
  view,
  award,
  index,
  total,
  room,
}: {
  view: TimecrewHostView;
  award: Award;
  index: number;
  total: number;
  room: string;
}) {
  const reduce = useReducedMotion();
  const key = `${room}:award:${award.id}`;
  const rolling = useLoudEffect(key, DRUMROLL_MS);
  const done = useHadTurn(key);
  useEffect(() => {
    if (rolling) tvSounds.play('drumroll');
  }, [rolling]);
  const shown = done && !rolling;
  const meta = theme.awards[award.id];
  return (
    <motion.li
      data-award={award.id}
      data-shown={shown ? '1' : undefined}
      initial={reduce ? false : { y: 60, scale: 0.96 }}
      animate={{ y: 0, scale: 1 }}
      transition={{ duration: 0.4, ease: ease.outQuint }}
      className="flex w-[520px] flex-col items-center gap-4 p-8 text-center"
      style={{ ...paperStyle(), color: colors.ink }}
    >
      <span style={{ fontFamily: textFont, fontSize: 26, color: colors.panel }}>
        {theme.tv.awardOf(index, total)}
      </span>
      <span style={{ fontFamily: displayFont, fontSize: 44, lineHeight: 1.05 }}>{meta.name}</span>
      <span style={{ fontFamily: textFont, fontSize: 28 }}>{meta.hint}</span>
      <span className="flex min-h-[120px] flex-wrap items-start justify-center gap-x-6 gap-y-3">
        {rolling && (
          <motion.span
            aria-hidden="true"
            animate={reduce ? undefined : { rotate: [0, -8, 8, -8, 0] }}
            transition={{ duration: 0.4, repeat: Infinity }}
            style={{ fontFamily: displayFont, fontSize: 60, color: colors.signal }}
          >
            ?
          </motion.span>
        )}
        {shown &&
          award.winnerIds.map((id) => (
            <motion.span
              key={id}
              className="flex w-[200px] flex-col items-center gap-1 text-center"
              initial={reduce ? false : { scale: 1.6, y: -20 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ duration: 0.35, ease: ease.outQuint }}
              style={{ fontFamily: textFont, fontSize: 30, fontWeight: 700 }}
            >
              <span className="relative">
                <PawnChip view={view} id={id} size={72} />
                <svg
                  className="absolute -bottom-2 -right-4"
                  width={40}
                  height={40}
                  viewBox="0 0 100 100"
                  aria-hidden="true"
                >
                  <FixTokenMark />
                </svg>
              </span>
              <span className="w-full truncate" style={{ fontStretch: '85%' }}>
                {view.contestants.find((c) => c.id === id)?.name}
              </span>
            </motion.span>
          ))}
      </span>
    </motion.li>
  );
}

function Awards({ view, room }: { view: TimecrewHostView; room: string }) {
  const audit = view.audit;
  if (!audit) return null;
  return (
    <div
      className="absolute flex flex-col items-center gap-8"
      style={{ left: BODY.x, top: BODY.y, width: BODY.w, height: BODY.h }}
    >
      <h2 style={{ fontFamily: displayFont, fontSize: 64, color: colors.mint }}>
        {theme.tv.audit}
      </h2>
      <ol className="flex justify-center gap-8">
        {audit.awards.map((a, i) => (
          <AwardCard key={a.id} view={view} award={a} index={i} total={audit.total} room={room} />
        ))}
      </ol>
    </div>
  );
}

/** Beats of the closing scene, in ms. */
const REBOOT = 0;
const ERA_FLASH = 1400;
const ERA_GAP = 450;
const DIRECTOR = ERA_FLASH + ERAS.length * ERA_GAP + 900;

function ClosingScene({
  view,
  room,
  gus,
}: {
  view: TimecrewHostView;
  room: string;
  gus: GusHerald;
}) {
  const reduce = useReducedMotion();
  const beats = [REBOOT + 10, ...ERAS.map((_, i) => ERA_FLASH + i * ERA_GAP), DIRECTOR];
  const beat = useBeats(`${room}:over`, beats);
  const flashKey = beat >= 1 ? `${room}:reboot` : null;
  const rebooting = useLoudEffect(flashKey, ERA_FLASH - 100);
  useEffect(() => {
    if (rebooting) tvSounds.play('sweep');
  }, [rebooting]);
  const director = beat >= beats.length;
  const said = useRef(false);
  useEffect(() => {
    if (!director || said.current) return;
    said.current = true;
    gus.say(directorCue(view), view.round);
    tvSounds.play('chime');
  }, [director, gus, view]);
  const broken = view.anomaly.era;
  const tileW = 270;
  const tileH = 170;
  const winners = view.winners ?? [];
  const leaders = [...view.contestants].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)).slice(0, 6);
  return (
    <div
      className="absolute flex flex-col items-center gap-8"
      style={{ left: BODY.x, top: BODY.y, width: BODY.w, height: BODY.h }}
    >
      <motion.p
        animate={rebooting && !reduce ? { scale: [1, 1.04, 1] } : { scale: 1 }}
        transition={{ duration: 0.5, repeat: rebooting ? 2 : 0 }}
        style={{ fontFamily: displayFont, fontSize: 48, color: colors.mint }}
      >
        {theme.tv.rebooting}
      </motion.p>
      <ol className="flex gap-4">
        {ERAS.map((era, i) => {
          const back = beat >= i + 2;
          const joke = era === broken;
          return (
            <li key={era} data-era={era} className="relative flex flex-col items-center gap-2">
              <motion.svg
                width={tileW}
                height={tileH}
                viewBox={`0 0 ${tileW} ${tileH}`}
                aria-hidden="true"
                animate={{ scale: back ? 1 : 0.92 }}
                transition={{ duration: 0.35, ease: ease.outQuint }}
              >
                <EraBackdrop
                  era={era}
                  id={`end-${era}`}
                  box={{ x: 0, y: 0, w: tileW, h: tileH }}
                  scene={{ x: 10, y: 10, w: tileW - 20, h: tileH - 20 }}
                  name={theme.eras[era].name}
                  plate={{ x: tileW / 2, y: tileH - 22, size: 18 }}
                />
                {/* The era waits dark until it is restored; the shade fades (opacity only). */}
                <motion.rect
                  width={tileW}
                  height={tileH}
                  rx={14}
                  fill={colors.consoleDeep}
                  initial={false}
                  animate={{ opacity: back ? 0 : 0.72 }}
                  transition={{ duration: reduce ? 0 : 0.4, ease: ease.outCubic }}
                />
                {back && joke && (
                  <motion.g
                    animate={reduce ? undefined : { scale: [1, 1.15, 1] }}
                    transition={{ duration: 0.9, repeat: Infinity }}
                    style={{ transformOrigin: `${tileW - 40}px 40px` }}
                  >
                    <svg x={tileW - 70} y={10} width={60} height={60} viewBox="0 0 100 100">
                      <AnomalyMark />
                    </svg>
                  </motion.g>
                )}
              </motion.svg>
              <span
                style={{
                  fontFamily: textFont,
                  fontSize: 27,
                  color: back ? (joke ? colors.signal : colors.gain) : colors.paperDim,
                }}
              >
                {back ? (joke ? theme.tv.stillBroken : theme.tv.restored) : '...'}
              </span>
            </li>
          );
        })}
      </ol>
      {director && (
        <motion.div
          data-director=""
          className="flex flex-col items-center gap-4"
          initial={reduce ? false : { y: 40, scale: 0.9 }}
          animate={{ y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: ease.outQuint }}
        >
          <p style={{ fontFamily: displayFont, fontSize: 44, color: colors.brass }}>
            {winners.length > 1 ? theme.tv.coDirectors : theme.tv.director}
          </p>
          <ul className="flex gap-10">
            {winners.map((id) => (
              <li
                key={id}
                className="flex items-center gap-4"
                style={{ fontFamily: displayFont, fontSize: 52, color: colors.paper }}
              >
                <PawnChip view={view} id={id} size={96} />
                {view.contestants.find((c) => c.id === id)?.name}
              </li>
            ))}
          </ul>
          <ol
            className="flex gap-6"
            aria-label={theme.screens.standings}
            style={{ fontFamily: textFont, fontSize: 28, color: colors.paperDim }}
          >
            {leaders.map((c) => (
              <li key={c.id} className="flex items-center gap-2 tabular-nums">
                <PawnChip view={view} id={c.id} size={32} />
                <span className="max-w-[180px] truncate">{c.name}</span>
                <svg width={26} height={26} viewBox="0 0 100 100" aria-hidden="true">
                  <FixTokenMark />
                </svg>
                {c.tokens}
              </li>
            ))}
          </ol>
        </motion.div>
      )}
    </div>
  );
}

export function AuditScreen({
  view,
  room,
  gus,
}: {
  view: TimecrewHostView;
  room: string;
  gus: GusHerald;
}) {
  return view.phase === 'over' ? (
    <ClosingScene view={view} room={room} gus={gus} />
  ) : (
    <Awards view={view} room={room} />
  );
}
