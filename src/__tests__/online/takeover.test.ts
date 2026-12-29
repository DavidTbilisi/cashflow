import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GameState } from '../../domain/entities/types'
import { RoomGuest, RETRY_EVERY, TAKE_OVER_AFTER, TAKE_OVER_STEP } from '../../online/guest'
import { RoomHost, type GamePort } from '../../online/host'
import { adoptGame, nextHosts, restoreGame, shareGame, type Profile, type RefusedReason, type Seat } from '../../online/protocol'
import { savedRoom, setTransport, useRoomStore } from '../../online/roomStore'
import { buildDecks } from '../../domain/services/cardService'
import { STARTING_PROFILES } from '../../domain/data/startingProfiles'
import { useGameStore } from '../../store/gameStore'
import { memoryTransport } from './memoryTransport'

const CODE = 'ABC234'
const who = (name: string): Profile => ({ name, job: 0, dreamId: '' })
const room = () => useRoomStore.getState()
const table = () => useGameStore.getState().game!
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)
let line: ReturnType<typeof memoryTransport>
const stops: (() => void)[] = []

/** A new game, without leaving it in this device's store. */
function deal(seats: Seat[]): GameState {
  useGameStore.getState().initGame(seats.map((s) => ({ name: s.name, color: s.color, profile: STARTING_PROFILES[s.job] })), 7)
  const game = table()
  useGameStore.getState().resetGame()
  return game
}

/** Someone else's device, hosting. */
async function otherHost(name: string) {
  let game: GameState | null = null
  const port: GamePort = {
    get: () => game,
    start: (seats) => { game = deal(seats) },
    run: () => {},
    remove: (id) => {
      const players = game!.players.map((p) => (p.id === id ? { ...p, out: true } : p))
      h.edit({ players, currentPlayerIndex: players.findIndex((p) => !p.out) })
    },
  }
  const host = new RoomHost(CODE, port, () => {}, who(name))
  await host.open(line.transport, () => {})
  const h = { host, game: () => game!, edit: (patch: Partial<GameState>) => { game = { ...game!, ...patch }; host.shareGame() } }
  stops.push(() => host.disband())
  return h
}

/** Another friend's device, which would host if asked, but never manages to. */
async function friend(name: string) {
  const f = { game: null as GameState | null, you: null as string | null, seats: [] as Seat[], refused: null as RefusedReason | null, asked: 0, me: null as unknown as RoomGuest }
  f.me = new RoomGuest(room().code ?? CODE, line.transport, `token-for-${name}`, who(name), {
    onRoom: (r) => { f.you = r.you; f.seats = r.seats },
    onGame: (g) => { f.game = g },
    onReconnecting: () => {},
    onRefused: (r) => { f.refused = r },
    onHostGone: async () => { f.asked++; return false },
  })
  await f.me.join()
  stops.push(() => f.me.stop())
  return f
}

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  sessionStorage.clear()
  line = memoryTransport()
  setTransport(line.transport)
})
afterEach(() => {
  room().leave()
  stops.splice(0).forEach((s) => s())
  vi.useRealTimers()
})

describe('when the host vanishes', () => {
  it('the next player hosts the same game, and the others find them', async () => {
    const maya = await otherHost('Maya')
    await room().joinRoom(CODE, who('Me'))
    const ben = await friend('Ben')
    maya.host.start()
    maya.edit({ currentPlayerIndex: 1, round: 4 })
    const before = table()

    line.loseHost(CODE)
    expect(room().reconnecting).toBe(true)
    await wait(TAKE_OVER_AFTER - 1000)
    expect(room().role).toBe('guest')
    await wait(RETRY_EVERY * 2 + 1000)

    expect(room()).toMatchObject({ role: 'host', code: CODE, mySeatId: 's1', reconnecting: false, tookOver: true })
    expect(room().seats.map((s) => [s.name, s.isHost, s.connected])).toEqual([['Maya', false, false], ['Me', true, true], ['Ben', false, true]])
    expect(table().players).toEqual(before.players)
    expect(table().round).toBe(4)
    expect(ben.you).toBe('s2')
    expect(ben.asked).toBe(0)

    // It is my turn, and what I do reaches Ben.
    useGameStore.getState().dispatch({ type: 'ROLL_DICE' })
    expect(ben.game!.currentTurnPhase).toBe('rolling')
    // A reload on this device can open the room again too.
    expect(savedRoom()!.code).toBe(CODE)
  })

  it('leaves the host time to come back', async () => {
    const maya = await otherHost('Maya')
    await room().joinRoom(CODE, who('Me'))
    maya.host.start()
    const back = line.loseHost(CODE)
    await wait(TAKE_OVER_AFTER - 3000)
    back()
    await wait(TAKE_OVER_AFTER * 3)
    expect(room()).toMatchObject({ role: 'guest', reconnecting: false, mySeatId: 's1' })
  })

  it('moves on to the player after that when the first one can’t', async () => {
    const maya = await otherHost('Maya')
    const ben = await friend('Ben')
    await room().joinRoom(CODE, who('Me'))
    maya.host.start()
    line.loseHost(CODE)
    await wait(TAKE_OVER_AFTER + RETRY_EVERY)
    expect(ben.asked).toBeGreaterThan(0)
    expect(room().role).toBe('guest')
    await wait(TAKE_OVER_STEP + RETRY_EVERY)
    expect(room()).toMatchObject({ role: 'host', mySeatId: 's2' })
    expect(ben.you).toBe('s1')
  })

  it('keeps the waiting room open', async () => {
    await otherHost('Maya')
    await room().joinRoom(CODE, who('Me'))
    const ben = await friend('Ben')
    line.loseHost(CODE)
    await wait(TAKE_OVER_AFTER + RETRY_EVERY * 3)
    expect(room()).toMatchObject({ role: 'host', phase: 'lobby' })
    expect(room().seats.map((s) => s.name)).toEqual(['Me', 'Ben'])
    room().startGame()
    expect(ben.game!.players.map((p) => p.name)).toEqual(['Me', 'Ben'])
  })

  it('does nothing after this player has left', async () => {
    const maya = await otherHost('Maya')
    await room().joinRoom(CODE, who('Me'))
    maya.host.start()
    line.loseHost(CODE)
    room().leave()
    await wait(60_000)
    expect(room().role).toBeNull()
    expect(line.rooms.size).toBe(0)
  })
})

describe('when the old host comes back', () => {
  /** This device hosts, drops out, and Ben's device opens the room instead. */
  async function replaced() {
    await room().createRoom(who('Me'))
    const code = room().code!
    const ben = await friend('Ben')
    room().startGame()
    const { seats } = room()
    const back = line.loseHost(code)
    ben.me.stop()
    let game = { ...table(), round: 9 }
    const host = new RoomHost(code, { get: () => game, start: () => {}, run: () => {}, remove: () => {} }, () => {}, {
      code, phase: 'playing', tokens: {}, game, savedAt: Date.now(), seats: seats.map((s) => ({ ...s, isHost: s.id === 's1' })),
    })
    await host.open(line.transport, () => {})
    stops.push(() => host.disband())
    return { host, back, code, setGame: (g: GameState) => { game = g } }
  }

  it('they rejoin as a player, in their own seat', async () => {
    const { host, back } = await replaced()
    back()
    expect(room()).toMatchObject({ role: 'guest', reconnecting: true })
    await wait(RETRY_EVERY + 100)
    expect(room()).toMatchObject({ role: 'guest', reconnecting: false, mySeatId: 's0' })
    expect(table().round).toBe(9)
    expect(host.seats[0].connected).toBe(true)
    expect(savedRoom()).toBeNull()
  })

  it('reopening the room after a reload does the same', async () => {
    const saved = await (async () => {
      const r = await replaced()
      return { ...r, record: localStorage.getItem('freedom_street_room')! }
    })()
    room().leave()
    localStorage.setItem('freedom_street_room', saved.record)
    await room().reopenRoom()
    expect(room()).toMatchObject({ role: 'guest', busy: false, mySeatId: 's0' })
    expect(table().round).toBe(9)
    expect(savedRoom()).toBeNull()
  })
})

describe('when the host leaves on purpose', () => {
  it('the next player hosts at once and the leaver is out', async () => {
    const maya = await otherHost('Maya')
    await room().joinRoom(CODE, who('Me'))
    const ben = await friend('Ben')
    maya.host.start()
    expect(maya.host.handOver()).toBe(true)
    line.rooms.delete(CODE)
    await wait(1100)
    expect(room()).toMatchObject({ role: 'host', phase: 'playing' })
    expect(table().players.map((p) => !!p.out)).toEqual([true, false, false])
    expect(table().currentPlayerIndex).toBe(1)
    await wait(RETRY_EVERY)
    expect(ben.you).toBe('s2')
    expect(ben.refused).toBeNull()
  })

  it('from this device: hands over, and is not asked to reopen the room', async () => {
    await room().createRoom(who('Me'))
    const ben = await friend('Ben')
    await friend('Cy')
    room().startGame()
    room().handOver()
    expect(ben.refused).toBeNull()
    expect(ben.game!.players[0].out).toBe(true)
    expect(ben.game!.status).toBe('in_progress')
    expect(room().role).toBeNull()
    expect(savedRoom()).toBeNull()
    await wait(1100)
    expect(ben.asked).toBe(1)
  })

  it('can still end the game for everyone', async () => {
    await room().createRoom(who('Me'))
    const ben = await friend('Ben')
    room().startGame()
    room().leave()
    expect(ben.refused).toBe('closed')
  })
})

describe('what a new host works with', () => {
  it('rebuilds the decks without the cards already played', () => {
    const seats = [0, 1].map((i) => ({ ...who(`P${i}`), id: `s${i}`, color: '#fff', connected: true, isHost: i === 0 }))
    const game = deal(seats)
    const [used, open, ...rest] = game.drawDecks.doodad!
    const played = { ...game, activeCard: open, drawDecks: { ...game.drawDecks, doodad: rest }, discardPiles: { doodad: [used] } }
    const sent = JSON.parse(JSON.stringify(shareGame(played)))
    expect(sent.drawDecks).toBeUndefined()
    expect(sent.seen).toEqual([used.id])

    const adopted = adoptGame(restoreGame(sent), 99)
    const ids = (cards: { id: string }[]) => cards.map((c) => c.id).sort()
    expect(ids(adopted.drawDecks.doodad!)).toEqual(ids(rest))
    expect(ids(adopted.drawDecks.market!)).toEqual(ids(buildDecks(1).market))
    expect(adopted.discardPiles.doodad).toEqual([used])
  })

  it('prefers players still in the game', () => {
    const seats = [0, 1, 2, 3].map((i) => ({ ...who(`P${i}`), id: `s${i}`, color: '#fff', connected: i !== 2, isHost: i === 0 }))
    const game = deal(seats)
    expect(nextHosts(seats, game).map((s) => s.id)).toEqual(['s1', 's3'])
    game.players[1] = { ...game.players[1], out: true }
    expect(nextHosts(seats, game).map((s) => s.id)).toEqual(['s3', 's1'])
  })
})
