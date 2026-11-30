import {
  DIE,
  ERAS,
  spaceAt,
  theme,
  type ClientAction,
  type Era,
  type RepairItem,
  type TimecrewPlayerView,
} from '@partybox/timecrew/client';
import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { buzz } from '../../../../lib/vibrate';
import { PawnToken } from '../../Pawn';
import { playerName, spaceName } from '../../shared';
import { colors, ease, eraPalettes, pawnStyle, spaceColors } from '../../tokens';
import { Frame } from '../Frame';
import { legalOf, type Of } from '../intents';
import type { ScreenProps } from '../types';
import { Btn, displayFont, Hint, Panel, Title } from '../ui';

const p = theme.phone;

const yourDie = (view: TimecrewPlayerView): number =>
  view.movers.find((m) => m.contestantId === view.you?.contestantId)?.die ?? DIE;

/** A die face: paper, chunky, with its number or its size. */
export function DieFace({ label, size = 168 }: { label: string; size?: number }) {
  return (
    <span
      className="grid place-items-center rounded-[34px] tabular-nums"
      style={{
        width: size,
        height: size,
        background: colors.paper,
        color: colors.ink,
        fontFamily: displayFont,
        fontSize: size * 0.42,
        boxShadow: `inset 0 -10px 0 #e3d3b2, 0 18px 30px -18px rgba(0,0,0,.9)`,
      }}
    >
      {label}
    </span>
  );
}

/** The die you rolled, landing with a small pop; still under reduced motion. */
export function RolledDie({ value }: { value: number }) {
  const reduced = useReducedMotion() ?? false;
  return (
    <div className="flex flex-col items-center gap-3 py-2">
      <motion.div
        initial={reduced ? false : { scale: 0.86, rotate: -8 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', duration: 0.45, bounce: 0.35 }}
      >
        <DieFace label={String(value)} size={128} />
      </motion.div>
      <p className="text-xl font-bold" style={{ color: colors.paper }}>
        {p.youRolled(value)}
      </p>
    </div>
  );
}

export function Roll({ view, send, busy }: ScreenProps) {
  const reduced = useReducedMotion() ?? false;
  const [rolling, setRolling] = useState(false);
  const action = legalOf(view.legalActions, 'roll')[0];
  if (!action) return null;
  const roll = () => {
    setRolling(true);
    buzz([30, 40, 60]);
    void send(action).then((r) => {
      if (!r.ok) setRolling(false);
    });
  };
  return (
    <Frame>
      <Title>{theme.phases.roll}</Title>
      <Hint>{view.herald}</Hint>
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <motion.button
          type="button"
          onClick={roll}
          disabled={busy || rolling}
          aria-label={p.tapToRoll}
          className="rounded-[34px] outline-offset-4 [-webkit-tap-highlight-color:transparent] focus-visible:outline focus-visible:outline-[3px]"
          style={{ outlineColor: colors.glow }}
          whileTap={reduced ? undefined : { scale: 0.94 }}
          animate={
            rolling && !reduced
              ? { rotate: [0, 160, 320, 360], scale: [1, 1.12, 0.97, 1] }
              : { rotate: 0, scale: 1 }
          }
          transition={{ duration: 0.65, ease: ease.outCubic }}
        >
          <DieFace label={rolling ? '?' : p.die(yourDie(view))} />
        </motion.button>
        <p className="text-2xl font-extrabold" style={{ color: colors.signal }}>
          {rolling ? p.rolling : p.tapToRoll}
        </p>
      </div>
    </Frame>
  );
}

export function Boost({ view, send, busy }: ScreenProps) {
  const boosts = legalOf(view.legalActions, 'useBoost');
  const pass = legalOf(view.legalActions, 'pass')[0];
  return (
    <Frame
      dock={
        pass && (
          <Btn tone="quiet" disabled={busy} onClick={() => void send(pass)}>
            {p.keepRoll}
          </Btn>
        )
      }
    >
      <Title>{p.boostTitle}</Title>
      {view.roll?.value != null && <RolledDie value={view.roll.value} />}
      {boosts.map((a) => (
        <ItemButton key={a.item} item={a.item} busy={busy} onClick={() => void send(a)} />
      ))}
    </Frame>
  );
}

function ItemButton({
  item,
  busy,
  onClick,
  price,
}: {
  item: keyof typeof theme.items;
  busy: boolean;
  onClick: () => void;
  price?: number;
}) {
  return (
    <Btn disabled={busy} onClick={onClick} className="flex items-center gap-3 py-3 text-left">
      <span className="min-w-0 flex-1">
        <span className="block text-xl">{theme.items[item].name}</span>
        <span className="block text-base font-normal" style={{ color: colors.paperDim }}>
          {theme.items[item].hint}
        </span>
      </span>
      {price !== undefined && (
        <span
          className="shrink-0 text-xl tabular-nums"
          style={{ color: colors.brass, fontFamily: displayFont }}
          aria-label={theme.screens.chronons(price)}
        >
          {p.price(price)}
        </span>
      )}
    </Btn>
  );
}

export function Fork({ view, send, busy }: ScreenProps) {
  const forks = legalOf(view.legalActions, 'chooseFork');
  return (
    <Frame>
      <Title>{p.forkTitle}</Title>
      <Hint>{view.herald}</Hint>
      {view.roll?.value != null && <RolledDie value={view.roll.value} />}
      {forks.map((a) => {
        const space = spaceAt(a.spaceId);
        return (
          <Btn
            key={a.spaceId}
            disabled={busy}
            onClick={() => void send(a)}
            className="flex items-center gap-3 py-3 text-left"
          >
            <span
              aria-hidden="true"
              className="h-10 w-10 shrink-0 rounded-[12px]"
              style={{
                background: `linear-gradient(${eraPalettes[space.era].sky}, ${eraPalettes[space.era].skyLow})`,
                boxShadow: `inset 0 0 0 3px ${spaceColors[space.type]}`,
              }}
            />
            <span className="min-w-0 flex-1">
              <span className="block text-xl">{spaceName(a.spaceId)}</span>
              <span className="block text-base font-normal" style={{ color: colors.paperDim }}>
                {theme.spaces[space.type].name}: {theme.spaces[space.type].hint}
              </span>
            </span>
          </Btn>
        );
      })}
    </Frame>
  );
}

export function Shop({ view, send, busy }: ScreenProps) {
  const buys = legalOf(view.legalActions, 'buy');
  const pass = legalOf(view.legalActions, 'pass')[0];
  const me = view.contestants.find((c) => c.id === view.you?.contestantId);
  return (
    <Frame
      dock={
        pass && (
          <Btn tone="quiet" disabled={busy} onClick={() => void send(pass)}>
            {p.noThanks}
          </Btn>
        )
      }
    >
      <Title>{p.shopTitle}</Title>
      {me && <Hint>{p.shopHint(me.chronons)}</Hint>}
      {buys.map((a) => (
        <ItemButton
          key={a.item}
          item={a.item}
          busy={busy}
          price={view.choice?.prices[a.item]}
          onClick={() => void send(a)}
        />
      ))}
    </Frame>
  );
}

/** Contestants to pick from, each with its pawn so the TV and the phone match. */
export function TargetPicker({
  view,
  targets,
  busy,
  onPick,
}: {
  view: TimecrewPlayerView;
  targets: { id: string; action: ClientAction }[];
  busy: boolean;
  onPick: (action: ClientAction) => void;
}) {
  return (
    <ul className="flex flex-col gap-2">
      {targets.map(({ id, action }) => {
        const index = view.contestants.findIndex((c) => c.id === id);
        const c = view.contestants[index];
        if (!c) return null;
        return (
          <li key={id}>
            <Btn
              disabled={busy}
              onClick={() => onPick(action)}
              className="flex w-full items-center gap-3 py-2 text-left"
            >
              <PawnToken style={pawnStyle(index)} size={40} />
              <span className="min-w-0 flex-1 truncate text-xl">{c.name}</span>
              <span
                className="shrink-0 tabular-nums"
                style={{ color: colors.brass, fontFamily: displayFont }}
                aria-label={theme.screens.chronons(c.chronons)}
              >
                {c.chronons}
              </span>
            </Btn>
          </li>
        );
      })}
    </ul>
  );
}

export function Challenge({ view, send, busy }: ScreenProps) {
  const challenges = legalOf(view.legalActions, 'challenge');
  return (
    <Frame>
      <Title>{p.challengeTitle}</Title>
      <Hint>{p.challengeHint}</Hint>
      <TargetPicker
        view={view}
        busy={busy}
        targets={challenges.map((a) => ({ id: a.targetId, action: a }))}
        onPick={(a) => void send(a)}
      />
    </Frame>
  );
}

/** You reached the anomaly this round and paid for a token. */
const boughtThisRound = (view: TimecrewPlayerView): number | null => {
  const e = view.log.find(
    (x) => x.type === 'tokenBought' && x.contestantId === view.you?.contestantId,
  );
  return e && e.type === 'tokenBought' ? e.price : null;
};

export function Repair({ view, send, busy }: ScreenProps) {
  const uses = legalOf(view.legalActions, 'useItem');
  const pass = legalOf(view.legalActions, 'pass')[0];
  const [picking, setPicking] = useState<RepairItem | null>(null);
  const bought = boughtThisRound(view);
  const items = [...new Set(uses.map((a) => a.item))];
  const forItem = (item: RepairItem) => uses.filter((a) => a.item === item);
  const choose = (item: RepairItem) => {
    const options = forItem(item);
    const only = options[0];
    if (options.length === 1 && only && !only.targetId && !only.era) void send(only);
    else setPicking(item);
  };
  const me = view.contestants.find((c) => c.id === view.you?.contestantId);
  const anomalyEra: Era = view.anomaly.era;

  return (
    <Frame
      dock={
        picking ? (
          <Btn tone="quiet" onClick={() => setPicking(null)}>
            {p.cancel}
          </Btn>
        ) : (
          pass && (
            <Btn tone="quiet" disabled={busy} onClick={() => void send(pass)}>
              {p.done}
            </Btn>
          )
        )
      }
    >
      <Title>{p.repairTitle}</Title>
      {bought !== null && (
        <Panel style={{ background: colors.brass, boxShadow: 'none' }}>
          <p className="text-lg font-bold" style={{ color: colors.ink }}>
            {p.boughtToken(bought)}
          </p>
        </Panel>
      )}
      <Hint>
        {p.anomalyIn(theme.eras[anomalyEra].name)}. {p.tokenPrice(view.tokenPrice)}
      </Hint>
      {view.you && !view.you.isRoller && me && (
        <Hint>{p.crewmateCalls(playerName(view, me.rollerId))}</Hint>
      )}
      {picking ? (
        <PickFor item={picking} view={view} uses={forItem(picking)} busy={busy} send={send} />
      ) : (
        items.length > 0 && (
          <>
            <p className="text-lg font-bold" style={{ color: colors.paper }}>
              {p.useItemTitle}
            </p>
            {items.map((item) => (
              <ItemButton key={item} item={item} busy={busy} onClick={() => choose(item)} />
            ))}
          </>
        )
      )}
    </Frame>
  );
}

function PickFor({
  item,
  view,
  uses,
  busy,
  send,
}: {
  item: RepairItem;
  view: TimecrewPlayerView;
  uses: Of<'useItem'>[];
  busy: boolean;
  send: ScreenProps['send'];
}) {
  const eras = uses.filter((a) => a.era);
  if (eras.length > 0) {
    return (
      <>
        <p className="text-lg font-bold" style={{ color: colors.paper }}>
          {p.pickEra}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {ERAS.flatMap((era) => {
            const a = eras.find((x) => x.era === era);
            if (!a) return [];
            return [
              <Btn
                key={era}
                disabled={busy}
                onClick={() => void send(a)}
                style={{
                  background: `linear-gradient(${eraPalettes[era].sky}, ${eraPalettes[era].skyLow})`,
                  color: eraPalettes[era].ink,
                  boxShadow: 'none',
                  textShadow: '0 1px 2px rgba(0,0,0,.5)',
                }}
              >
                {theme.eras[era].name}
              </Btn>,
            ];
          })}
        </div>
      </>
    );
  }
  return (
    <>
      <p className="text-lg font-bold" style={{ color: colors.paper }}>
        {p.pickTarget(theme.items[item].name)}
      </p>
      <TargetPicker
        view={view}
        busy={busy}
        targets={uses.flatMap((a) => (a.targetId ? [{ id: a.targetId, action: a }] : []))}
        onPick={(a) => void send(a)}
      />
    </>
  );
}
