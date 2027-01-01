import { create } from 'zustand'
import { STARTING_PROFILES } from '../domain/data/startingProfiles'
import { DREAMS } from '../domain/data/fastTrack'
import { initDice } from '../domain/services/diceService'
import { mayAct } from '../domain/rules/trading'
import { runUngated, setActionGate, useGameStore, type TurnAction } from '../store/gameStore'
import { randomSeed } from '../utils/randomSeed'
import { RoomGuest } from './guest'
import { RoomHost, playerIdFor, type GamePort, type RoomRecord } from './host'
import { checkForUpdate } from '../pwa'
import { adoptGame, cleanProfile, makeCode, type Profile, type RefusedReason, type RoomPhase, type Seat } from './protocol'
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
  /** This player became the host when the last one went, and hasn't been told yet. */
  tookOver: boolean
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
  /** Host only: leave, and let the next player host. Closes the room when nobody is there. */
  handOver: () => void
  dismissTookOver: () => void
  leave: () => void
}

export const ERRORS: Record<ConnectError | RefusedReason, string> = {
  not_found: 'No open room has that code. Check it with the host, who needs to keep the game open.',
  taken: 'That room is still closing. Try again in a minute.',
  offline: 'Couldn’t connect. Check your internet connection and try again.',
  blocked: 'You’re online, but this device and the host’s couldn’t reach each other.',
  full: 'That room already has four players.',
  version: 'The host is on a different version of the game. Both of you, refresh the page, choose “Update now” if it appears, and try again.',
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

const EMPTY = { role: null, busy: false, code: null, phase: 'lobby' as RoomPhase, seats: [], mySeatId: null, reconnecting: false, tookOver: false }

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

  const iMay = (action: string) => {
    const { seats, mySeatId, phase } = get()
    const game = useGameStore.getState().game
    return phase === 'playing' && !!game && !!mySeatId && mayAct(game, playerIdFor(seats, mySeatId), action)
  }

  /** `wanted` is asked once the room is open, in case this player left in the meantime. */
  const openAsHost = async (code: string, from: Profile | RoomRecord, wanted = () => true) => {
    const room: RoomHost = new RoomHost(code, gamePort, () => {
      if (host !== room) return
      set({ phase: room.phase, seats: room.seats })
      write(localStorage, ROOM_KEY, room.record())
    }, from)
    await room.open(transport, () => { if (host === room) stepDown(room) })
    if (!wanted()) return room.disband()
    if ('code' in from && from.game) {
      initDice(randomSeed())
      useGameStore.setState({ game: from.game })
    }
    guest?.stop()
    guest = null
    host = room
    forget(sessionStorage, JOINED_KEY)
    setAddress(null)
    setActionGate((name) => !name.startsWith('debug') && iMay(name))
    stopWatching = useGameStore.subscribe((s) => s.game, () => {
      room.shareGame()
      write(localStorage, ROOM_KEY, room.record())
    })
    set({ role: 'host', busy: false, reconnecting: false, code, phase: room.phase, seats: room.seats, mySeatId: room.seats.find((s) => s.isHost)!.id })
    write(localStorage, ROOM_KEY, room.record())
  }

  const makeGuest = (code: string, profile: Profile, seat: string | null = null) => {
    const me: RoomGuest = new RoomGuest(code, transport, myToken(), profile, {
      onRoom: (room) => {
        if (guest !== me) return
        write(sessionStorage, JOINED_KEY, code)
        setAddress(code)
        if (room.phase === 'lobby' || !room.you) useGameStore.getState().resetGame()
        set({ role: 'guest', busy: false, code, phase: room.phase, seats: room.seats, mySeatId: room.you })
      },
      onGame: (game) => { if (guest === me) useGameStore.setState({ game }) },
      onReconnecting: (reconnecting) => { if (guest === me) set({ reconnecting }) },
      onRefused: (reason) => {
        if (guest !== me) return
        if (reason === 'version') checkForUpdate()
        end(ERRORS[reason])
      },
      onHostGone: () => takeOver(me, code),
    }, seat)
    guest = me
    setActionGate((name, args) => {
      // Never runs here: the host does it and sends back the new table.
      if (!name.startsWith('debug') && iMay(name) && !get().reconnecting) me.act(name as TurnAction, args)
      return false
    })
    return me
  }

  /** False when the room can't be opened: the host is back, someone else was first, or we're offline. */
  const takeOver = async (me: RoomGuest, code: string): Promise<boolean> => {
    const { seats, mySeatId, phase } = get()
    const { game } = useGameStore.getState()
    if (guest !== me || !mySeatId || (phase === 'playing' && !game)) return false
    try {
      await openAsHost(code, {
        code,
        phase,
        // In a game every seat stays, because seat i plays player i. In the waiting room people just sit down again.
        seats: seats.filter((s) => phase === 'playing' || s.id === mySeatId).map((s) => ({ ...s, isHost: s.id === mySeatId })),
        tokens: {},
        game: game && adoptGame(game, randomSeed()),
        savedAt: Date.now(),
      }, () => guest === me)
    } catch {
      return false
    }
    if (host) set({ tookOver: true })
    return true
  }

  /** Someone took over while this device was out of touch: go back to the table as a player. */
  const stepDown = (room: RoomHost) => {
    const mine = room.seats.find((s) => s.isHost)!
    stopWatching?.()
    stopWatching = null
    host = null
    room.disband()
    forget(localStorage, ROOM_KEY)
    set({ role: 'guest', tookOver: false })
    makeGuest(room.code, mine, mine.id).rejoin()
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
        await openAsHost(room.code, room)
      } catch (e) {
        if (e !== 'taken') return set({ busy: false, error: ERRORS[e as ConnectError] ?? ERRORS.offline })
        // Another player is hosting it by now, so take our seat at their table.
        const mine = room.seats.find((s) => s.isHost)!
        const me = makeGuest(room.code, mine, mine.id)
        try {
          await me.join()
          forget(localStorage, ROOM_KEY)
        } catch {
          me.stop()
          end(ERRORS.taken)
        }
      }
    },

    joinRoom: async (code, profile) => {
      if (get().busy || get().role) return
      write(localStorage, ME_KEY, profile)
      useGameStore.getState().resetGame()
      set({ busy: true, error: null })
      const me = makeGuest(code, profile)
      try {
        await me.join()
      } catch (e) {
        me.leave()
        end(ERRORS[e as ConnectError] ?? ERRORS.offline)
      }
    },

    dismissTookOver: () => set({ tookOver: false }),

    handOver: () => {
      if (!host?.handOver()) return get().leave()
      forget(localStorage, ROOM_KEY)
      end()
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
