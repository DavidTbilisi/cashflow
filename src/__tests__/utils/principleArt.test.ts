import { describe, expect, it } from 'vitest'
import { PRINCIPLES } from '../../domain/data/principles'
import { principleArt } from '../../utils/principleArt'

describe('principle pictures', () => {
  it('has a picture for every principle', () => {
    expect(PRINCIPLES.filter((p) => !principleArt(p.id)).map((p) => p.id)).toEqual([])
  })

  it('has no picture without a principle', () => {
    const ids = new Set(PRINCIPLES.map((p) => `../../assets/rules/${p.id}.webp`))
    expect(Object.keys(import.meta.glob('../../assets/rules/*.webp')).filter((file) => !ids.has(file))).toEqual([])
  })
})
