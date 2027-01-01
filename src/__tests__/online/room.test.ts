import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GameState } from '../../domain/entities/types'
import { RoomGuest, RETRY_EVERY } from '../../online/guest'
import { SILENT_AFTER } from '../../online/host'
import { checkAction, makeCode, readCode, type Profile, type RefusedReason, type RoomPhase, type Seat } from '../../online/protocol'
import { savedRoom, setTransport, useRoomStore } from '../../online/roomStore'
import { useGameStore } from '../../store/gameStore'
import { memoryTransport } from './memoryTransport'

const ANNA: Profile = { name: 'Anna', job: 2, dreamId: 'x' }
const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve() }
const table = () => useGameStore.getState().game!
const room = () => useRoomStore.getState()
let line: ReturnType<typeof memoryTransport>

/** A friend on another device: only sees what the host sends. */
async function friend(name: string, token = `token-for-${name}`) {
  const f = {
    game: null as GameState | null,
    room: null as { you: string | null; phase: RoomPhase; seats: Seat[] } | null,
    refused: null as RefusedReason | null,
    reconnecting: false,
    me: null as unknown as RoomGuest,
  }
  f.me = new RoomGuest(room().code!, line.transport, token, { ...ANNA, name }, {
    onRoom: (r) => { f.room = r },
    onGame: (g) => { f.game = g },
    onReconnecting: (r) => { f.reconnecting = r },
    onRefused: (r) => { f.refused = r },
    onHostGone: async () => false,
  })
  await f.me.join()
  return f
}

/** The host takes a whole turn, whatever they land on. */
function hostTurn() {
  const s = useGameStore.getState()
  s.dispatch({ type: 'ROLL_DICE' })
  s.dispatch({ type: 'MOVE_COMPLETE' })
  useGameStore.setState({ game: { ...table(), currentTurnPhase: 'end_check', activeCard: null, marketOffer: null, pendingPurchase: null } })
  s.dispatch({ type: 'END_TURN' })
}

beforeEach(async () => {
  vi.useFakeTimers()
  localStorage.clear()
  sessionStorage.clear()
  line = memoryTransport()
  setTransport(line.transport)
  await room().createRoom({ name: 'Host', job: 0, dreamId: '' })
})
afterEach(() => {
  room().leave()
  vi.useRealTimers()
})

describe('waiting room', () => {
  it('seats friends with their own name, job and color', async () => {
    const anna = await friend('Anna')
    const ben = await friend('Ben')
    expect(room().seats.map((s) => s.name)).toEqual(['Host', 'Anna', 'Ben'])
    expect(new Set(room().seats.map((s) => s.color)).size).toBe(3)
    expect(anna.room!.you).toBe('s1')
    expect(ben.room!.seats).toEqual(room().seats)
  })

  it('shows changes to everyone', async () => {
    const anna = await friend('Anna')
    const ben = await friend('Ben')
    anna.me.setProfile({ ...ANNA, name: 'Annie', job: 4 })
    expect(ben.room!.seats[1]).toMatchObject({ name: 'Annie', job: 4 })
  })

  it('refuses a fifth player', async () => {
    for (const n of ['A', 'B', 'C']) await friend(n)
    expect((await friend('D')).refused).toBe('full')
    expect(room().seats).toHaveLength(4)
  })

  it('needs a friend before it can start', () => {
    room().startGame()
    expect(useGameStore.getState().game).toBeNull()
  })

  it('frees the seat of someone who leaves', async () => {
    const anna = await friend('Anna')
    anna.me.leave()
    expect(room().seats.map((s) => s.name)).toEqual(['Host'])
  })
})

describe('playing', () => {
  it('starts the same game for everyone, without showing the face-down cards', async () => {
    const anna = await friend('Anna')
    room().startGame()
    expect(anna.room!.phase).toBe('playing')
    expect(anna.game!.players.map((p) => p.name)).toEqual(['Host', 'Anna'])
    expect(anna.game!.players[1].profession).toBe('Engineer')
    expect(anna.game!.drawDecks).toEqual({})
    expect(anna.game!.rngSeed).toBe(0)
  })

  it('uses new dice every game', async () => {
    await friend('Anna')
    room().startGame()
    const first = table().rngSeed
    room().playAgain()
    room().startGame()
    expect(table().rngSeed).not.toBe(first)
  })

  it('ignores a friend who acts out of turn', async () => {
    const anna = await friend('Anna')
    room().startGame()
    anna.me.act('dispatch', [{ type: 'ROLL_DICE' }])
    expect(table().currentTurnPhase).toBe('idle')
  })

  it('lets a friend play their turn, and stops the host playing it for them', async () => {
    const anna = await friend('Anna')
    room().startGame()
    hostTurn()
    expect(table().currentPlayerIndex).toBe(1)

    useGameStore.getState().dispatch({ type: 'ROLL_DICE' })
    expect(table().currentTurnPhase).toBe('idle')

    anna.me.act('dispatch', [{ type: 'ROLL_DICE' }])
    expect(table().currentTurnPhase).toBe('rolling')
    expect(anna.game!.lastDiceRoll).toEqual(table().lastDiceRoll)
    anna.me.act('dispatch', [{ type: 'MOVE_COMPLETE' }])
    expect(anna.game!.players[1].boardPosition).toBe(table().players[1].boardPosition)
    expect(anna.game!.players[1].boardPosition).toBeGreaterThan(0)
  })

  it('counts a double tap once', async () => {
    const anna = await friend('Anna')
    room().startGame()
    hostTurn()
    const debt = () => table().players[1].finances.liabilities.find((l) => l.id === 'bank_loan')?.totalOwed ?? 0
    const link = (anna.me as unknown as { link: { send: (m: unknown) => void } }).link
    const rev = (anna.me as unknown as { rev: number }).rev
    link.send({ t: 'act', rev, name: 'takeLoan', args: [1000] })
    link.send({ t: 'act', rev, name: 'takeLoan', args: [1000] })
    expect(debt()).toBe(1000)
  })

  it('does not replace the game saved on the host’s device', async () => {
    localStorage.setItem('cashflow_save', '"mine"')
    await friend('Anna')
    room().startGame()
    hostTurn()
    expect(localStorage.getItem('cashflow_save')).toBe('"mine"')
  })
})

describe('dropping out', () => {
  it('keeps the seat of someone who loses connection, and brings them back by themselves', async () => {
    const anna = await friend('Anna')
    room().startGame()
    line.cutAll()
    expect(room().seats[1].connected).toBe(false)
    expect(anna.reconnecting).toBe(true)
    hostTurn()

    await vi.advanceTimersByTimeAsync(RETRY_EVERY + 10)
    expect(anna.reconnecting).toBe(false)
    expect(room().seats[1].connected).toBe(true)
    expect(anna.game!.currentPlayerIndex).toBe(1)
    anna.me.act('dispatch', [{ type: 'ROLL_DICE' }])
    expect(table().currentTurnPhase).toBe('rolling')
  })

  it('notices someone who goes silent without hanging up', async () => {
    const anna = await friend('Anna')
    room().startGame()
    ;(anna.me as unknown as { stop: () => void; link: unknown }).link = null
    await vi.advanceTimersByTimeAsync(SILENT_AFTER + 5000)
    expect(room().seats[1].connected).toBe(false)
  })

  it('lets a player take their seat back from another device, but not someone else’s', async () => {
    const anna = await friend('Anna')
    const ben = await friend('Ben')
    room().startGame()
    ;(anna.me as unknown as { done: boolean }).done = true
    ;(anna.me as unknown as { link: { close: () => void } }).link.close()
    const phone = await friend('Anna', 'token-new-phone')
    expect(phone.room!.you).toBeNull()
    phone.me.claim('s2')
    expect(phone.room!.you).toBeNull()
    phone.me.claim('s1')
    expect(phone.room!.you).toBe('s1')
    expect(phone.game!.players).toHaveLength(3)
    expect(ben.room!.seats[1].connected).toBe(true)
  })

  it('plays on when someone leaves, and the last one left wins', async () => {
    const anna = await friend('Anna')
    const ben = await friend('Ben')
    room().startGame()
    anna.me.leave()
    expect(table().players[1].out).toBe(true)
    expect(table().status).toBe('in_progress')
    hostTurn()
    expect(table().currentPlayerIndex).toBe(2)
    ben.me.leave()
    expect(table().status).toBe('completed_win')
    expect(table().winnerId).toBe('p0')
  })

  it('lets the host skip someone who is away', async () => {
    await friend('Anna')
    room().startGame()
    hostTurn()
    useGameStore.getState().skipTurn()
    expect(table().currentPlayerIndex).toBe(0)
    expect(table().round).toBe(2)
  })

  it('tells everyone when the host closes the room', async () => {
    const anna = await friend('Anna')
    room().leave()
    expect(anna.refused).toBe('closed')
    expect(room().role).toBeNull()
  })

  it('opens the same game again after the host’s page reloads', async () => {
    const anna = await friend('Anna')
    room().startGame()
    hostTurn()
    const before = table()
    const saved = localStorage.getItem('freedom_street_room')!
    room().leave() // clears the page's state…
    localStorage.setItem('freedom_street_room', saved) // …which a reload would have left behind
    expect(savedRoom()!.code).toBeTruthy()
    await room().reopenRoom()
    expect(table()).toEqual(JSON.parse(JSON.stringify(before)))
    const again = await friend('Anna') // same token
    expect(again.room!.you).toBe('s1')
    again.me.act('dispatch', [{ type: 'ROLL_DICE' }])
    expect(table().currentTurnPhase).toBe('rolling')
    void anna
  })
})

describe('joining through the store', () => {
  it('reports a code nobody is hosting', async () => {
    room().leave()
    await room().joinRoom('ZZZZZZ', ANNA)
    expect(room().error).toMatch(/No open room/)
    expect(room().busy).toBe(false)
    // …and leaves this device able to play on its own.
    useGameStore.getState().resetGame()
    await flush()
  })
})

describe('codes and checks', () => {
  it('reads codes however they are pasted', () => {
    const code = makeCode()
    expect(readCode(code.toLowerCase())).toBe(code)
    expect(readCode(` ${code.slice(0, 3)}-${code.slice(3)} `)).toBe(code)
    expect(readCode(`https://davidtbilisi.github.io/freedom-street/?room=${code}`)).toBe(code)
    expect(readCode('hello')).toBeNull()
  })

  it('refuses actions that make no sense', async () => {
    await friend('Anna')
    room().startGame()
    const g = table()
    expect(checkAction(g, 'takeLoan', [1e9])).toBeNull()
    expect(checkAction(g, 'takeLoan', [-1000])).toBeNull()
    expect(checkAction(g, 'passMarket', [])).toBeNull()
    expect(checkAction(g, 'skipPending', [])).toBeNull()
    expect(checkAction(g, 'resolveCard', [null, true])).toBeNull()
    expect(checkAction(g, 'rollDiceWith', [3])).toBeNull()
    expect(checkAction(g, 'removePlayer' as never, ['p0'])).toBeNull()
  })
})

describe('trading online', () => {
  const shop = { id: 'shop', name: 'Shop', assetClass: 'business' as const, purchasePrice: 2000, currentValue: 2000, monthlyPassiveIncome: 100, monthlyExpense: 0, leverageUsed: false, liabilityAmount: 0, acquiredAtTurn: 1, cardId: '' }
  const owners = () => table().players.map((p) => p.finances.assets.length)

  it('only the friend who was asked can answer, outside their turn', async () => {
    const anna = await friend('Anna')
    const ben = await friend('Ben')
    room().startGame()
    await flush()
    useGameStore.setState({ game: { ...table(), players: table().players.map((p, i) => (i ? p : { ...p, finances: { ...p.finances, assets: [shop] } })) } })
    useGameStore.getState().offerTrade({ to: 'p1', give: ['shop'], get: [], cash: -100 })
    await flush()
    expect(anna.game!.trade).toMatchObject({ from: 'p0', to: 'p1' })

    ben.me.act('answerTrade', [true])
    useGameStore.getState().answerTrade(true) // the host made the offer, so can't accept it either
    anna.me.act('withdrawTrade', [])
    await flush()
    expect(owners()).toEqual([1, 0, 0])
    expect(table().trade).toBeTruthy()

    anna.me.act('answerTrade', [true])
    await flush()
    expect(owners()).toEqual([0, 1, 0])
    expect(anna.game!.players[1].finances.assets[0].name).toBe('Shop')
    expect(ben.game!.trade).toBeNull()
  })

  it('a friend can make the offer on their own turn', async () => {
    const anna = await friend('Anna')
    room().startGame()
    await flush()
    hostTurn()
    useGameStore.setState({ game: { ...table(), players: table().players.map((p, i) => (i ? p : { ...p, finances: { ...p.finances, assets: [shop] } })) } })
    await flush()
    anna.me.act('offerTrade', [{ to: 'p0', give: [], get: ['shop'], cash: 100 }])
    await flush()
    expect(table().trade).toMatchObject({ from: 'p1', to: 'p0' })
    useGameStore.getState().answerTrade(true)
    expect(owners()).toEqual([0, 1])
  })
})
