import { beforeEach, describe, expect, it } from 'vitest'
import { useGameStore } from '../../store/gameStore'
import { computerMove } from '../../domain/rules/computerPlayer'
import { finishComputerTurns, playComputerMove } from '../../store/computerTurns'
import { STARTING_PROFILES } from '../../domain/data/startingProfiles'
import { smallDealCards } from '../../domain/data/cards/smallDealCards'
import { bigDealCards } from '../../domain/data/cards/bigDealCards'
import { decisionCards } from '../../domain/data/cards/decisionCards'
import { doodadCards } from '../../domain/data/cards/doodadCards'
import { createRng } from '../../utils/randomSeed'
import { loadGame } from '../../utils/persistence'
import type { Card, ComputerLevel, GameState, NECSTAnswers, PlayerState } from '../../domain/entities/types'

const game = () => useGameStore.getState().game!
const seat = (computer?: ComputerLevel) => ({ name: computer ?? 'Me', color: '#fff', profile: STARTING_PROFILES[0], dreamId: 'dream_orphanage', computer })
const start = (...levels: (ComputerLevel | undefined)[]) => useGameStore.getState().initGame(levels.map(seat), 5)
const change = (patch: Partial<GameState>, player: Partial<PlayerState> = {}, cash = 100_000) =>
  useGameStore.setState({
    game: {
      ...game(),
      ...patch,
      players: game().players.map((p, i) => (i === 0 ? { ...p, ...player, finances: { ...p.finances, cashBalance: cash, ...player.finances } } : p)),
    },
  })
const find = (deck: Card[], id: string) => deck.find((c) => c.id === id)!
const always = () => 0 // every chance comes up
const never = () => 0.999
const truth = (n: number) => Object.fromEntries(['need', 'entry', 'control', 'scale', 'time'].map((k, i) => [k, i < n])) as unknown as NECSTAnswers

beforeEach(() => localStorage.clear())

describe('what an expert computer decides', () => {
  beforeEach(() => start('expert', undefined))
  const answer = (card: Card, cash?: number, rng = always) => {
    change({ currentTurnPhase: 'action', activeCard: card }, {}, cash)
    return computerMove(game(), rng)
  }

  it('buys a deal that pays, when it has the cash', () => {
    const house = find(smallDealCards, 'sd_house_3_2')
    expect(answer(house)).toEqual({ name: 'resolveCard', args: [house, true] })
    expect(answer(house, 4000)).toEqual({ name: 'resolveCard', args: [house, false] })
  })

  it('passes on things that only cost money', () => {
    for (const card of [find(smallDealCards, 'sd_coins'), find(decisionCards, 'dec_04'), doodadCards.find((c) => c.lifestyleCategory === 'want')!]) {
      expect(answer(card), card.id).toEqual({ name: 'resolveCard', args: [card, false] })
    }
  })

  it('pays for a Need, like everyone else', () => {
    const need = doodadCards.find((c) => c.lifestyleCategory === 'need')!
    expect(answer(need, 0)).toEqual({ name: 'resolveCard', args: [need, true] })
  })

  it('judges a venture by its facts, and can misread them', () => {
    const gym = { ...find(bigDealCards, 'bd_gym'), necstTruth: truth(2) }
    expect(answer(gym)).toEqual({ name: 'resolveNECST', args: [truth(2)] })
    expect(answer(gym, undefined, never)).not.toEqual({ name: 'resolveNECST', args: [truth(2)] })
  })

  it('turns down a venture it can’t pay for', () => {
    const gym = { ...find(bigDealCards, 'bd_gym'), necstTruth: truth(5) }
    expect(answer(gym, 20_000)).toEqual({ name: 'resolveNECST', args: [truth(0)] })
  })

  it('buys its own Dream but not someone else’s', () => {
    const space = (dreamId: string) => game().boardSpaces.find((s) => s.dreamId === dreamId)!.id
    const offer = (dreamId: string) => {
      change({ currentTurnPhase: 'action', pendingPurchase: { kind: 'dream', spaceId: space(dreamId), label: '', cost: 100_000, cashFlow: 0 } }, {}, 500_000)
      return computerMove(game()).name
    }
    expect(offer('dream_orphanage')).toBe('buyPending')
    expect(offer('dream_everest')).toBe('skipPending')
  })

  it('pays back a bank loan before it rolls', () => {
    useGameStore.getState().takeLoan(3000)
    change({}, { finances: game().players[0].finances }, 0)
    expect(computerMove(game())).toEqual({ name: 'payOffDebt', args: ['bank_loan', 3] })
  })
})

describe('computers at the table', () => {
  it('play their turns and stop when a person is up', () => {
    start(undefined, 'beginner', 'expert')
    expect(playComputerMove()).toBe(false)
    change({ currentTurnPhase: 'end_check' })
    useGameStore.getState().dispatch({ type: 'END_TURN' })
    expect(game().currentPlayerIndex).toBe(1)
    finishComputerTurns(createRng(1))
    expect(game().currentPlayerIndex).toBe(0)
    expect(game().round).toBe(2)
  })

  it('are still computers after saving and loading', () => {
    start(undefined, 'beginner')
    useGameStore.getState().leaveGame()
    expect(loadGame()!.players.map((p) => [p.isHuman, p.computer])).toEqual([[true, undefined], [false, 'beginner']])
  })

  it('end the game when no person is left in it', () => {
    start(undefined, 'beginner', 'expert')
    change({ currentTurnPhase: 'end_check' }, {}, -500_000)
    useGameStore.getState().dispatch({ type: 'END_TURN' })
    expect(game().status).toBe('completed_fail')
  })

  it('win by being the last one left', () => {
    start(undefined, 'beginner')
    change({ currentTurnPhase: 'end_check' }, {}, -500_000)
    useGameStore.getState().dispatch({ type: 'END_TURN' })
    expect(game().winnerId).toBe('p1')
  })

  it.each(['beginner', 'expert'] as const)('a %s never gets stuck', (level) => {
    for (let i = 0; i < STARTING_PROFILES.length; i++) {
      useGameStore.getState().initGame([{ ...seat(level), profile: STARTING_PROFILES[i] }], i + 1)
      const rng = createRng(i)
      for (let turn = game().turn, moves = 0; game().status === 'in_progress' && game().turn < 120; moves++) {
        playComputerMove(rng)
        if (game().turn !== turn) { turn = game().turn; moves = 0 }
        if (moves > 40) throw new Error(`stuck in ${game().currentTurnPhase} on ${game().activeCard?.id}`)
      }
    }
  }, 20_000)
})
