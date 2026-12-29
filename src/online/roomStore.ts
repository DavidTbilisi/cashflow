import { create } from 'zustand'
import type { GameState } from '../domain/entities/types'
import { STARTING_PROFILES } from '../domain/data/startingProfiles'
import { DREAMS } from '../domain/data/fastTrack'
import { initDice } from '../domain/services/diceService'
import { runUngated, setActionGate, useGameStore, type TurnAction } from '../store/gameStore'
import { randomSeed } from '../utils/randomSeed'
import { RoomGuest } from './guest'
import { RoomHost, type GamePort, type RoomRecord } from './host'
import { cleanProfile, makeCode, type Profile, type RefusedReason, type RoomPhase, type Seat } from './protocol'
import { peerTransport, type ConnectError, type Transport } from './transport'

const ROOM_KEY = 'freedom_street_room'
const ME_KEY = 'freedom_street_me'
const TOKEN_KEY = 'freedom_street_token'
const JOINED_KEY = 'freedom_street_joined'
const ROOM_LASTS = 24 * 60 * 60 * 1000

interface RoomState {
  role: 'host' | 'guest' | null
  /** A room is being opened or joined. */
  busy: boolean
  code: string | null
  phase: RoomPhase
  seats: Seat[]
  mySeatId: string | null
  reconnecting: boolean
  /** Why the last attempt failed, or why the room ended. */
  error: string | null

  createRoom: (profile: Profile) => Promise<void>
  /** Open this device's own room again after its page was reloaded or closed. */
  reopenRoom: () => Promise<void>
  joinRoom: (code: string, profile: Profile) => Promise<void>
  claimSeat: (seatId: string) => void
  setProfile: (profile: Profile) => void
  startGame: () => void
  playAgain: () => void
  removeSeat: (seatId: string) => void
  leave: () => void
}

const ERRORS: Record<ConnectError | RefusedReason, string> = {
  not_found: 'No open room has that code. Check it with the host, who needs to keep the game open.',
  taken: 'That room is still closing. Try again in a minute.',
  offline: 'Couldn’t connect. Check your internet connection. Some office and school networks block direct connections; mobile data usually works.',
  full: 'That room already has four players.',
  version: 'The host is on a different version of the game. Both of you, refresh the page and try again.',
  removed: 'The host removed you from the room.',
  closed: 'The host closed the room.',
}

const read = <T>(storage: Storage, key: string): T | null => {
  try { return JSON.parse(storage.getItem(key) ?? 'null') as T | null } catch { return null }
}
const write = (storage: Storage, key: string, value: unknown) => {
  try { storage.setItem(key, JSON.stringify(value)) } catch { /* storage full or blocked */ }
}
const forget = (storage: Storage, key: string) => {
  try { storage.removeItem(key) } catch { /* blocked */ }
}

/** The name, job and Dream this person used last time. */
export const savedProfile = (): Profile => cleanProfile(read<Profile>(localStorage, ME_KEY) ?? { dreamId: DREAMS[0].id }, '')

/** The room this device was hosting, if it can still be opened again. */
export function savedRoom(): RoomRecord | null {
  const room = read<RoomRecord>(localStorage, ROOM_KEY)
  return room?.phase === 'playing' && room.game?.status === 'in_progress' && Date.now() - room.savedAt < ROOM_LASTS ? room : null
}

/** The room this tab had joined before a reload. */
export const joinedCode = () => read<string>(sessionStorage, JOINED_KEY)

/** Tells the host this is the same person after a reload. Per tab, so two tabs can be two players. */
function myToken(): string {
  const token = read<string>(sessionStorage, TOKEN_KEY)
    ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('')
  write(sessionStorage, TOKEN_KEY, token)
  return token
}

function setAddress(code: string | null) {
  history.replaceState(null, '', code ? `?room=${code}` : location.pathname)
}

const gamePort: GamePort = {
  get: () => useGameStore.getState().game,
  start: (seats) => useGameStore.getState().initGame(
    seats.map((s) => ({ name: s.name, color: s.color, profile: STARTING_PROFILES[s.job], dreamId: s.dreamId })),
    randomSeed(),
  ),
  run: (name, args) => runUngated(() => (useGameStore.getState()[name] as (...a: unknown[]) => void)(...args)),
  remove: (playerId) => useGameStore.getState().removePlayer(playerId),
}

let transport: Transport = peerTransport
let host: RoomHost | null = null
let guest: RoomGuest | null = null
let stopWatching: (() => void) | null = null

/** Tests connect rooms in memory. */
export const setTransport = (t: Transport) => { transport = t }

const EMPTY = { role: null, busy: false, code: null, phase: 'lobby' as RoomPhase, seats: [], mySeatId: null, reconnecting: false }

export const useRoomStore = create<RoomState>((set, get) => {
  const end = (error: string | null = null) => {
    stopWatching?.()
    stopWatching = null
    host = null
    guest = null
    setActionGate(null)
    forget(sessionStorage, JOINED_KEY)
    setAddress(null)
    useGameStore.getState().resetGame()
    set({ ...EMPTY, error })
  }

  const myTurn = () => {
    const { seats, mySeatId, phase } = get()
    const game = useGameStore.getState().game
    return phase === 'playing' && !!game && seats[game.currentPlayerIndex]?.id === mySeatId
  }

  const openAsHost = async (code: string, from: Profile | RoomRecord) => {
    const room: RoomHost = new RoomHost(code, gamePort, () => {
      if (host !== room) return
      set({ phase: room.phase, seats: room.seats })
      write(localStorage, ROOM_KEY, room.record())
    }, from)
    await room.open(transport)
    host = room
    setActionGate((name) => !name.startsWith('debug') && myTurn())
    stopWatching = useGameStore.subscribe((s) => s.game, () => {
      room.shareGame()
      write(localStorage, ROOM_KEY, room.record())
    })
    set({ role: 'host', busy: false, code, phase: room.phase, seats: room.seats, mySeatId: 's0' })
  }

  return {
    ...EMPTY,
    error: null,

    createRoom: async (profile) => {
      if (get().busy || get().role) return
      write(localStorage, ME_KEY, profile)
      set({ busy: true, error: null })
      try {
        useGameStore.getState().resetGame()
        await openAsHost(makeCode(), profile)
      } catch (e) {
        set({ busy: false, error: ERRORS[e as ConnectError] ?? ERRORS.offline })
      }
    },

    reopenRoom: async () => {
      const room = savedRoom()
      if (!room || get().busy || get().role) return
      set({ busy: true, error: null })
      try {
        initDice(randomSeed())
        useGameStore.setState({ game: room.game as GameState })
        await openAsHost(room.code, room)
      } catch (e) {
        useGameStore.getState().resetGame()
        set({ busy: false, error: ERRORS[e as ConnectError] ?? ERRORS.offline })
      }
    },

    joinRoom: async (code, profile) => {
      if (get().busy || get().role) return
      write(localStorage, ME_KEY, profile)
      useGameStore.getState().resetGame()
      set({ busy: true, error: null })
      const me: RoomGuest = new RoomGuest(code, transport, myToken(), profile, {
        onRoom: (room) => {
          if (guest !== me) return
          write(sessionStorage, JOINED_KEY, code)
          setAddress(code)
          if (room.phase === 'lobby') useGameStore.getState().resetGame()
          set({ role: 'guest', busy: false, code, phase: room.phase, seats: room.seats, mySeatId: room.you })
        },
        onGame: (game) => { if (guest === me) useGameStore.setState({ game }) },
        onReconnecting: (reconnecting) => { if (guest === me) set({ reconnecting }) },
        onRefused: (reason) => { if (guest === me) end(ERRORS[reason]) },
      })
      guest = me
      setActionGate((name, args) => {
        // Never runs here: the host does it and sends back the new table.
        if (!name.startsWith('debug') && myTurn() && !get().reconnecting) me.act(name as TurnAction, args)
        return false
      })
      try {
        await me.join()
      } catch (e) {
        me.leave()
        end(ERRORS[e as ConnectError] ?? ERRORS.offline)
      }
    },

    claimSeat: (seatId) => guest?.claim(seatId),

    setProfile: (profile) => {
      write(localStorage, ME_KEY, profile)
      host?.setProfile(profile)
      guest?.setProfile(profile)
    },

    startGame: () => host?.start(),

    playAgain: () => {
      if (!host) return
      useGameStore.getState().resetGame()
      host.backToLobby()
    },

    removeSeat: (seatId) => host?.removeSeat(seatId),

    leave: () => {
      if (host) {
        host.close()
        forget(localStorage, ROOM_KEY)
      }
      guest?.leave()
      end()
    },
  }
})
