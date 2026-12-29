import type { CSSProperties } from 'react'
import neighborhood from '../../assets/neighborhood.webp'
import { FAST_TRACK_SPACES, RAT_RACE_SPACES } from '../../domain/data/boardSpaces'
import type { BoardSpace, PlayerState, SpaceType } from '../../domain/entities/types'
import { useGameStore } from '../../store/gameStore'
import { BOARD_RINGS, ringCell, spaceNumber } from '../../utils/boardRing'
import { PlayerAvatar } from '../players/PlayerAvatar'

type TileKind = 'paycheck' | 'opportunity' | 'market' | 'expense' | 'giving' | 'anchor' | 'cards' | 'gateway'

const KIND_STYLE: Record<TileKind, { bg: string; fg: string; glyph: string; legend: string }> = {
  paycheck:    { bg: 'var(--tile-paycheck)', fg: 'var(--tile-paycheck-text)', glyph: '$', legend: 'Paycheck' },
  opportunity: { bg: 'var(--tile-opportunity)', fg: 'var(--tile-opportunity-text)', glyph: '◇', legend: 'Opportunity' },
  expense:     { bg: 'var(--tile-expense)', fg: 'var(--tile-expense-text)', glyph: '−', legend: 'Expense' },
  market:      { bg: 'var(--tile-market)', fg: 'var(--tile-market-text)', glyph: '↗', legend: 'Market' },
  anchor:      { bg: 'var(--tile-anchor)', fg: 'var(--tile-anchor-text)', glyph: '⚓\uFE0E', legend: 'Anchor' },
  cards:       { bg: 'var(--tile-cards)', fg: 'var(--tile-cards-text)', glyph: '✦', legend: 'Card' },
  giving:      { bg: 'var(--tile-giving)', fg: 'var(--tile-giving-text)', glyph: '♡', legend: 'Charity' },
  gateway:     { bg: 'var(--tile-gateway)', fg: 'var(--tile-gateway-text)', glyph: '»', legend: 'Fast Track' },
}

const SPACE_KIND: Record<SpaceType, TileKind> = {
  payday: 'paycheck', cashflow_day: 'paycheck',
  opportunity: 'opportunity', business_investment: 'opportunity',
  market: 'market',
  doodad: 'expense', baby: 'expense', downsized: 'expense', tax_audit: 'expense', divorce: 'expense', lawsuit: 'expense',
  charity: 'giving', dream: 'giving',
  anchor_milestone: 'anchor',
  card_draw: 'cards',
  fast_track_entry: 'gateway',
  neutral: 'anchor',
}

const LABEL_OVERRIDE: Record<string, string> = {
  PAYDAY: 'Paycheck', 'FAST TRACK': 'Fast Track', 'The Market': 'Market', 'CASHFLOW Day': 'Cashflow Day',
}

/** Space name as the board prints it. */
export const spaceLabel = (space: BoardSpace | undefined): string =>
  space ? LABEL_OVERRIDE[space.label] ?? space.label : ''

export const trackSpaces = (player: PlayerState): BoardSpace[] =>
  player.boardTrack === 'rat_race' ? RAT_RACE_SPACES : FAST_TRACK_SPACES

export function NeighborhoodBoard() {
  const game = useGameStore((s) => s.game)
  if (!game) return null

  const player = game.players[game.currentPlayerIndex]
  const onRatRace = player.boardTrack === 'rat_race'
  const spaces = trackSpaces(player)
  const rings = BOARD_RINGS[player.boardTrack]
  const here = player.boardPosition

  // Spaces crossed by this turn's move, so the route stays visible after landing.
  const move = game.turnLog.findLast((e) => e.turn === game.turn && e.playerId === player.id && e.kind === 'landing')
  const travelled = new Set<number>()
  if (move?.fromPos != null && move.toPos === here) {
    for (let i = move.fromPos; i !== here && travelled.size < spaces.length; i = (i + 1) % spaces.length) travelled.add(i)
  }

  const kinds = onRatRace
    ? (['paycheck', 'opportunity', 'expense', 'market', 'anchor', 'cards', 'giving'] as const)
    : (['paycheck', 'opportunity', 'giving', 'expense'] as const)
  const legendName = (k: TileKind) =>
    onRatRace ? KIND_STYLE[k].legend
      : ({ paycheck: 'Cashflow Day', opportunity: 'Business', giving: 'Dream or charity', expense: 'Setback' } as Partial<Record<TileKind, string>>)[k]

  const roll = (game.lastDiceRoll ?? []).reduce((a, b) => a + b, 0)
  const hint =
    game.currentTurnPhase === 'idle' ? 'Roll the die to move clockwise'
      : game.currentTurnPhase === 'rolling' ? `Rolled a ${roll}. Move ${roll} ${roll === 1 ? 'space' : 'spaces'} clockwise`
        : move?.fromPos != null ? `Rolled a ${move.roll ?? roll} · ${spaceNumber(move.fromPos)} → ${spaceNumber(here)}` : ''

  const ringVars = {
    '--wcols': rings.wide.cols, '--wrows': rings.wide.rows,
    '--ncols': rings.narrow.cols, '--nrows': rings.narrow.rows,
  } as CSSProperties

  return (
    <section className="panel p-3 md:p-[23px]" aria-label="Game board">
      <div className="mb-3 flex items-end justify-between gap-4 md:mb-4">
        <h1 className="display text-[32px] lg:text-[45px]">{onRatRace ? 'The neighborhood' : 'The Fast Track'}</h1>
        <span className="label-mono pb-1 md:pb-2">
          {onRatRace ? 'Rat Race' : 'Fast Track'} / Turn {String(game.turn).padStart(2, '0')}
        </span>
      </div>

      <div className="board-ring" style={ringVars}>
        {spaces.map((space, i) => {
          const w = ringCell(i, rings.wide)
          const n = ringCell(i, rings.narrow)
          return (
            <Tile
              key={space.id}
              space={space}
              index={i}
              active={i === here}
              travelled={travelled.has(i)}
              pawns={game.players.filter((p) => !p.out && p.boardTrack === player.boardTrack && p.boardPosition === i)}
              currentId={player.id}
              style={{ '--wc': w.col, '--wr': w.row, '--nc': n.col, '--nr': n.row } as CSSProperties}
            />
          )
        })}

        <div className="board-center relative m-1 overflow-hidden rounded-[10px] bg-sand">
          <img
            src={neighborhood}
            alt="Illustrated neighborhood with a corner shop, market stalls, a workshop and houses"
            className="art absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute bottom-2.5 left-2.5 max-w-[calc(100%-20px)] rounded-[10px] bg-forest px-3 py-2 text-on-forest md:bottom-3.5 md:left-3.5 md:px-4 md:py-2.5">
            <p className="label-mono !text-[10px] !text-lime">{onRatRace ? 'Fast Track' : 'How to win'}</p>
            <p className="text-[12px] leading-snug md:text-[13px]">
              {onRatRace ? 'Cover your expenses with passive income' : 'Buy your Dream, or reach your Cashflow Day goal'}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="text-[14px]">
          <span className="font-semibold">On space {spaceNumber(here)}, {spaceLabel(spaces[here])}</span>
          {hint && <span className="text-fog"> · {hint}</span>}
        </p>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-fog">
          {kinds.map((k) => (
            <li key={k} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] border border-(--tile-edge) text-[10px] leading-none"
                style={{ background: KIND_STYLE[k].bg, color: KIND_STYLE[k].fg }}
              >
                {KIND_STYLE[k].glyph}
              </span>
              {legendName(k)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Tile({
  space, index, active, travelled, pawns, currentId, style,
}: {
  space: BoardSpace
  index: number
  active: boolean
  travelled: boolean
  pawns: PlayerState[]
  currentId: string
  style: CSSProperties
}) {
  const kind = KIND_STYLE[SPACE_KIND[space.type]]
  const label = spaceLabel(space)
  return (
    <div
      className="board-tile relative flex min-w-0 flex-col overflow-hidden rounded-[6px] px-[3px] py-1 md:justify-between"
      title={`${spaceNumber(index)} ${label}`}
      aria-current={active ? 'location' : undefined}
      style={{
        ...style,
        background: active ? 'var(--color-pine)' : kind.bg,
        color: active ? 'var(--color-card)' : kind.fg,
        boxShadow: active ? 'inset 0 0 0 1.5px var(--tile-here-edge)' : travelled ? 'inset 0 0 0 2px var(--tile-travelled)' : 'inset 0 0 0 .65px var(--tile-edge)',
      }}
    >
      <span className="flex items-center justify-between font-data text-[10px] font-medium leading-none">
        {spaceNumber(index)}
        <span aria-hidden>{kind.glyph}</span>
      </span>
      <span
        className={`board-tile-label line-clamp-2 font-medium leading-[1.1] ${active ? 'text-card' : space.type === 'fast_track_entry' ? 'text-on-lime' : 'text-snow'}`}
      >
        {label}
      </span>
      {pawns.length > 0 && (
        <span className="absolute bottom-[2px] right-[2px] flex origin-bottom-right scale-[.8] md:right-[3px] md:scale-100 md:bottom-auto md:top-1/2 md:-translate-y-1/2">
          {pawns.map((p, i) => (
            <span key={p.id} style={{ marginLeft: i ? -4 : 0 }} className="flex rounded-full ring-1 ring-card">
              <PlayerAvatar player={p} size={pawns.length > 1 ? 15 : 17} active={p.id === currentId} />
            </span>
          ))}
        </span>
      )}
    </div>
  )
}
