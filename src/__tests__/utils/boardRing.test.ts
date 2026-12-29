import { describe, expect, it } from 'vitest'
import { BOARD_RINGS, ringCell, ringSize, spaceNumber } from '../../utils/boardRing'
import { FAST_TRACK_SPACES, RAT_RACE_SPACES } from '../../domain/data/boardSpaces'

const CASES = [
  ['rat_race', RAT_RACE_SPACES.length],
  ['fast_track', FAST_TRACK_SPACES.length],
] as const

describe('board ring', () => {
  for (const [track, count] of CASES) {
    for (const shape of ['wide', 'narrow'] as const) {
      it(`${track} / ${shape}: gives every space its own edge cell, each next to the last`, () => {
        const ring = BOARD_RINGS[track][shape]
        expect(ringSize(ring)).toBe(count)
        const cells = Array.from({ length: count }, (_, i) => ringCell(i, ring))
        expect(new Set(cells.map((c) => `${c.col},${c.row}`)).size).toBe(count)
        cells.forEach((c, i) => {
          expect(c.col === 1 || c.col === ring.cols || c.row === 1 || c.row === ring.rows).toBe(true)
          const next = cells[(i + 1) % count]
          expect(Math.abs(next.col - c.col) + Math.abs(next.row - c.row)).toBe(1)
        })
      })
    }
  }

  it('starts top-left and numbers spaces from 01', () => {
    expect(ringCell(0, BOARD_RINGS.rat_race.wide)).toEqual({ col: 1, row: 1 })
    expect(spaceNumber(0)).toBe('01')
    expect(spaceNumber(39)).toBe('40')
  })
})
