import type { Card, GameState, NECSTAnswers, TradeOffer } from '../domain/entities/types'
import type { TurnAction } from '../store/gameStore'
import { TURN_ACTIONS } from '../store/gameStore'
import { ALL_BOARD_SPACES } from '../domain/data/boardSpaces'
import { STARTING_PROFILES } from '../domain/data/startingProfiles'
import { DREAMS } from '../domain/data/fastTrack'
import { pilesOf, rebuildDecks } from '../domain/services/cardService'

/** Raise when messages change, so an out-of-date page asks for a refresh instead of misbehaving. */
export const PROTOCOL = 6
export const MAX_PLAYERS = 4

/** What a player chooses about themselves. `job` is an index into STARTING_PROFILES. */
export interface Profile {
  name: string
  job: number
  dreamId: string
}

export interface Seat extends Profile {
  id: string
  color: string
  connected: boolean
  isHost: boolean
}

export type RoomPhase = 'lobby' | 'playing'
export type RefusedReason = 'full' | 'version' | 'removed' | 'closed'

export type GuestMessage =
  | { t: 'hello'; v: number; token: string; profile: Profile; seat: string | null }
  | { t: 'claim'; seatId: string }
  | { t: 'profile'; profile: Profile }
  | { t: 'act'; rev: number; name: TurnAction; args: unknown[] }
  | { t: 'ping' }
  | { t: 'bye' }

export type HostMessage =
  | { t: 'room'; you: string | null; phase: RoomPhase; seats: Seat[] }
  | { t: 'game'; rev: number; game: SharedGame }
  | { t: 'refused'; reason: RefusedReason }
  /** The host is leaving on purpose, and this guest is to open the room again. */
  | { t: 'next' }
  | { t: 'ping' }

/**
 * The game as guests see it: the face-down decks and dice seed stay with the host.
 * `seen` lists the discarded cards, so a guest who takes over can rebuild the decks.
 */
export type SharedGame = Omit<GameState, 'boardSpaces' | 'drawDecks' | 'discardPiles' | 'rngSeed'> & { seen: string[] }

export function shareGame(game: GameState): SharedGame {
  const { boardSpaces: _b, drawDecks: _d, discardPiles, rngSeed: _s, ...shared } = game
  return { ...shared, seen: [...new Set(Object.values(discardPiles).flatMap((pile) => pile.map((c) => c.id)))] }
}

export function restoreGame({ seen, ...shared }: SharedGame): GameState {
  return { ...shared, boardSpaces: ALL_BOARD_SPACES, drawDecks: {}, discardPiles: pilesOf(seen), rngSeed: 0 }
}

/** A guest's copy of the game, made complete enough to run it. */
export function adoptGame(game: GameState, seed: number): GameState {
  const seen = Object.values(game.discardPiles).flatMap((pile) => pile.map((c) => c.id))
  if (game.activeCard) seen.push(game.activeCard.id)
  return { ...game, drawDecks: rebuildDecks(seed, seen), rngSeed: seed }
}

/** Who hosts if the host goes, in order. Every device works out the same list. */
export function nextHosts(seats: Seat[], game: GameState | null): Seat[] {
  const out = (s: Seat) => Number(!!game?.players[seats.indexOf(s)]?.out)
  return seats.filter((s) => s.connected && !s.isHost).sort((a, b) => out(a) - out(b))
}

// ── Room codes ───────────────────────────────────────────────────────────────

const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // no I, L, O, 0 or 1: easy to read aloud
const CODE_LENGTH = 6

export function makeCode(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(CODE_LENGTH)), (n) => CODE_LETTERS[n % CODE_LETTERS.length]).join('')
}

/** Accepts a code or a whole invite link; null when neither. */
export function readCode(text: string): string | null {
  const fromLink = text.match(/[?&]room=([a-z0-9]+)/i)?.[1]
  const code = (fromLink ?? text).replace(/[\s-]/g, '').toUpperCase()
  return code.length === CODE_LENGTH && [...code].every((c) => CODE_LETTERS.includes(c)) ? code : null
}

export const inviteLink = (code: string) => `${location.origin}${location.pathname}?room=${code}`

// ── Checking what guests send ────────────────────────────────────────────────

export function cleanProfile(p: Partial<Profile> | undefined, fallbackName: string): Profile {
  const name = typeof p?.name === 'string' ? p.name.trim().slice(0, 20) : ''
  return {
    name: name || fallbackName,
    job: Number.isInteger(p?.job) && STARTING_PROFILES[p!.job!] ? p!.job! : 0,
    dreamId: DREAMS.some((d) => d.id === p?.dreamId) ? p!.dreamId! : DREAMS[0].id,
  }
}

/** Cards are never sent: the host always uses the card on its own table. */
export function argsToSend(name: TurnAction, args: unknown[]): unknown[] {
  return name === 'resolveCard' || name === 'borrowAndBuy' ? [null, ...args.slice(1)] : args
}

const NECST_KEYS: (keyof NECSTAnswers)[] = ['need', 'entry', 'control', 'scale', 'time']

/** The arguments to run a guest's action with, or null when it makes no sense right now. */
export function checkAction(game: GameState, name: TurnAction, args: unknown[]): unknown[] | null {
  if (!TURN_ACTIONS.includes(name) || !Array.isArray(args) || game.status !== 'in_progress') return null
  const phase = game.currentTurnPhase
  const player = game.players[game.currentPlayerIndex]
  const card: Card | null = game.activeCard
  switch (name) {
    case 'dispatch': {
      const type = (args[0] as { type?: string } | undefined)?.type
      return type === 'ROLL_DICE' || type === 'MOVE_COMPLETE' || type === 'END_TURN' ? [{ type }] : null
    }
    case 'rollDiceWith':
      return player.fastTrackDiceChoice && [1, 2, 3].includes(args[0] as number) ? [args[0]] : null
    case 'resolveCard':
      return card && phase === 'action' && typeof args[1] === 'boolean' && !(card.requiresNECST && args[1]) ? [card, args[1]] : null
    case 'borrowAndBuy':
      return card && phase === 'action' ? [card] : null
    case 'resolveNECST': {
      const a = args[0] as NECSTAnswers | undefined
      if (!card?.requiresNECST || !a) return null
      return [Object.fromEntries(NECST_KEYS.map((k) => [k, a[k] === true])), args[1] === true]
    }
    case 'chooseDeal':
      return args[0] === 'small' || args[0] === 'big' ? [args[0]] : null
    case 'sellMarketAsset':
      return phase === 'market_prompt' && typeof args[0] === 'string' ? [args[0]] : null
    case 'sellToBank':
      return phase === 'rescue' && typeof args[0] === 'string' ? [args[0]] : null
    case 'passMarket':
      return phase === 'market_prompt' ? [] : null
    case 'skipPending':
      return game.pendingPurchase ? [] : null
    case 'offerTrade': {
      const o = args[0] as Partial<TradeOffer> | undefined
      const ids = (list: unknown): list is string[] => Array.isArray(list) && list.every((id) => typeof id === 'string')
      return typeof o?.to === 'string' && ids(o.give) && ids(o.get) && Number.isSafeInteger(o.cash)
        ? [{ to: o.to, give: o.give, get: o.get, cash: o.cash }] : null
    }
    case 'answerTrade':
      return phase === 'trade' && typeof args[0] === 'boolean' ? [args[0]] : null
    case 'ventureStep':
      return null // ventures are for games on one screen, for now
    case 'takeLoan':
      return args[0] === 1000 ? [1000] : null
    case 'payOffDebt':
      return typeof args[0] === 'string' && player.finances.liabilities.some((l) => l.id === args[0]) ? [args[0], 1] : null
    default:
      return []
  }
}
