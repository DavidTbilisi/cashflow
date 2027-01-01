import { beforeEach, describe, expect, it } from 'vitest'
import type { GameState, PlayerHistoryPoint, PlayerState } from '../../domain/entities/types'
import { STARTING_PROFILES } from '../../domain/data/startingProfiles'
import { principleById } from '../../domain/data/principles'
import { BANKRUPT_REASON } from '../../domain/rules/winRules'
import { endingOf, storyOf, takeawayOf } from '../../domain/rules/gameStory'
import { useGameStore } from '../../store/gameStore'
import { playComputerMove } from '../../store/computerTurns'

const game = () => useGameStore.getState().game!
const setup = (...computers: (undefined | 'beginner' | 'expert')[]) =>
  useGameStore.getState().initGame(
    computers.map((computer, i) => ({ name: `P${i}`, color: '#fff', profile: STARTING_PROFILES[i], computer })), 5)
const withPlayer = (i: number, patch: Partial<PlayerState>, rest: Partial<GameState> = {}): GameState =>
  ({ ...game(), ...rest, players: game().players.map((p, j) => (j === i ? { ...p, ...patch } : p)) })
const point = (turn: number, patch: Partial<PlayerHistoryPoint>): PlayerHistoryPoint =>
  ({ turn, netWorth: 0, passiveIncome: 0, totalIncome: 0, totalExpenses: 0, cashFlow: 100, cashBalance: 0, ...patch })
const texts = (g: GameState, i = 0) => storyOf(g, g.players[i]).map((m) => m.text)

describe('how a game ended', () => {
  beforeEach(() => localStorage.clear())

  it('names the Dream that won it', () => {
    setup(undefined)
    const space = game().boardSpaces.find((s) => s.dreamId === 'dream_jet')!
    const g = withPlayer(0, { boardTrack: 'fast_track', dreamId: 'dream_jet', dreamsOwned: [space.id] }, { status: 'completed_win', winnerId: 'p0', turn: 90 })
    expect(endingOf(g)).toMatchObject({ kind: 'dream', title: 'A dream come true' })
    expect(endingOf(g).detail).toContain('Private Jet')
    expect(texts(g).at(-1)).toBe('Bought their Dream: Private Jet.')
  })

  it('tells a CASHFLOW Day win from being the last one left', () => {
    setup(undefined, undefined)
    const won = { status: 'completed_win', winnerId: 'p0' } as const
    expect(endingOf(withPlayer(0, { boardTrack: 'fast_track', cashflowDayIncome: 150000, cashflowDayGoal: 140000 }, won)).kind).toBe('cashflow_day')
    expect(endingOf(withPlayer(1, { out: true, outTurn: 7, outReason: BANKRUPT_REASON }, won)).kind).toBe('last_standing')
  })

  it('says "Beaten" when a computer wins', () => {
    setup(undefined, 'expert')
    expect(endingOf({ ...game(), status: 'completed_win', winnerId: 'p1' }).title).toBe('Beaten this time')
  })

  it('does not call the computers bankrupt when the last person is', () => {
    setup(undefined, 'expert', 'beginner')
    const g = withPlayer(0, { out: true, outTurn: 7, outReason: BANKRUPT_REASON }, { status: 'completed_fail', failureReason: BANKRUPT_REASON })
    expect(storyOf(g, g.players[0]).at(-1)).toEqual({ turn: 7, text: 'Went bankrupt.' })
    expect(texts(g, 1)).not.toContain('Went bankrupt.')
  })
})

describe("a player's story", () => {
  beforeEach(() => localStorage.clear())

  it('puts the moments in order', () => {
    setup(undefined)
    const g = withPlayer(0, { fastTrackTurn: 40 }, {
      history: { p0: [point(1, {}), point(5, { passiveIncome: 200 }), point(9, { cashFlow: -50 }), point(12, { cashFlow: -300 })] },
    })
    expect(storyOf(g, g.players[0]).map((m) => m.turn)).toEqual([1, 5, 12, 40])
    expect(texts(g)[1]).toContain('$200')
    expect(texts(g)[2]).toContain('$300')
  })

  it('works for a game saved before these moments were recorded', () => {
    setup(undefined)
    const g = { ...withPlayer(0, { profession: undefined }), history: {} }
    expect(texts(g)).toEqual(['Started out in the Rat Race.'])
  })

  it('points a player who is still in the Rat Race at their next anchor', () => {
    setup(undefined, undefined)
    const anchors = game().players[1].anchors.map((a) => ({ ...a, unlocked: a.anchorId === 'door' || a.anchorId === 'scale' }))
    const g = withPlayer(1, { anchors }, { status: 'completed_win', winnerId: 'p0' })
    expect(takeawayOf(g, g.players[1])?.principleId).toBe('emergency-buffer')
  })

  it('points the last one standing at their next anchor too', () => {
    setup(undefined, undefined)
    const g = withPlayer(1, { out: true, outTurn: 7, outReason: BANKRUPT_REASON }, { status: 'completed_win', winnerId: 'p0' })
    expect(takeawayOf(g, g.players[0])?.text).toContain('Next time, start with the Door')
  })

  it('has nothing to teach someone who left', () => {
    setup(undefined, undefined)
    useGameStore.getState().removePlayer('p1')
    expect(takeawayOf(game(), game().players[1])).toBeNull()
    expect(storyOf(game(), game().players[1]).at(-1)?.text).toBe('Left the game.')
  })

  it('makes sense for whole games', () => {
    let finished = 0
    for (let seed = 1; seed <= 4; seed++) {
      let n = seed * 7919
      const rng = () => (n = (n * 16807) % 2147483647) / 2147483647
      useGameStore.getState().initGame([{ name: 'Ada', color: '#fff', profile: STARTING_PROFILES[seed], computer: 'expert' }], seed)
      for (let i = 0; i < 4000 && game().status === 'in_progress'; i++) playComputerMove(rng)
      if (game().status === 'in_progress') continue
      finished++
      const [player] = game().players
      const story = storyOf(game(), player)
      const all = [endingOf(game()).detail, ...story.map((m) => m.text), takeawayOf(game(), player)!.text].join(' ')
      expect(all).not.toMatch(/undefined|NaN|null/)
      expect(story.map((m) => m.turn)).toEqual(story.map((m) => m.turn).sort((a, b) => a - b))
      expect(principleById(takeawayOf(game(), player)!.principleId)).toBeTruthy()
      if (player.boardTrack === 'fast_track') expect(story.some((m) => m.text.includes('Fast Track'))).toBe(true)
    }
    expect(finished).toBeGreaterThan(0)
  }, 20_000)
})
