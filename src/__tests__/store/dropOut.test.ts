import { beforeEach, describe, expect, it } from 'vitest'
import { useGameStore } from '../../store/gameStore'
import { STARTING_PROFILES } from '../../domain/data/startingProfiles'

const game = () => useGameStore.getState().game!
const setup = (n: number) => {
  useGameStore.getState().initGame(Array.from({ length: n }, (_, i) => ({ name: `P${i}`, color: '#fff', profile: STARTING_PROFILES[i] })), 5)
}
const bankruptTurn = () => {
  const i = game().currentPlayerIndex
  const players = game().players.map((p, j) => (j === i ? { ...p, finances: { ...p.finances, cashBalance: -500_000 } } : p))
  useGameStore.setState({ game: { ...game(), players, currentTurnPhase: 'end_check' } })
  useGameStore.getState().dispatch({ type: 'END_TURN' })
}
const endTurn = () => {
  useGameStore.setState({ game: { ...game(), currentTurnPhase: 'end_check' } })
  useGameStore.getState().dispatch({ type: 'END_TURN' })
}

describe('dropping out of a shared game', () => {
  beforeEach(() => localStorage.clear())

  it('a bankrupt player is out and the others play on, without them', () => {
    setup(3)
    bankruptTurn()
    expect(game().status).toBe('in_progress')
    expect(game().players[0].out).toBe(true)
    expect(game().currentPlayerIndex).toBe(1)
    endTurn()
    expect(game().currentPlayerIndex).toBe(2)
    expect(game().round).toBe(1)
    endTurn()
    expect(game().currentPlayerIndex).toBe(1)
    expect(game().round).toBe(2)
  })

  it('the last player left wins', () => {
    setup(2)
    bankruptTurn()
    expect(game().status).toBe('completed_win')
    expect(game().winnerId).toBe('p1')
  })

  it('playing alone, bankruptcy still ends the game', () => {
    setup(1)
    bankruptTurn()
    expect(game().status).toBe('completed_fail')
  })
})
