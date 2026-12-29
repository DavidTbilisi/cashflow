import type { PlayerState } from '../../domain/entities/types'

// Relationship capital reads as a strength, not a danger — fuller is better,
// so the colour warms up as the network deepens (inverse of the Time gauge).
function socialColor(ratio: number): string {
  if (ratio >= 0.6) return 'var(--color-seafoam)'
  if (ratio >= 0.3) return 'var(--color-honey)'
  return 'var(--color-fog)'
}

interface Props { player: PlayerState }

export function SocialGauge({ player }: Props) {
  const { socialCapital, socialCapitalCap } = player
  const ratio = socialCapitalCap > 0 ? Math.min(socialCapital / socialCapitalCap, 1) : 0
  const pct = Math.round(ratio * 100)
  const color = socialColor(ratio)

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between text-[14px]">
        <span className="font-semibold">Network</span>
        <span className="money" style={{ color }}>{socialCapital} of {socialCapitalCap}</span>
      </div>
      <div className="track h-2"><div className="track-fill" style={{ width: `${pct}%`, background: color }} /></div>
      <p className="mt-1.5 text-[13px] text-fog">Social capital opens off-market deals and favors.</p>
    </div>
  )
}
