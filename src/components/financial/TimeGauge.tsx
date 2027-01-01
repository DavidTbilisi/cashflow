import type { PlayerState } from '../../domain/entities/types'

function timeColor(ratio: number): string {
  if (ratio <= 0.15) return 'var(--color-flame)'
  if (ratio <= 0.4)  return 'var(--color-honey)'
  return 'var(--color-seafoam)'
}

interface Props { player: PlayerState }

export function TimeGauge({ player }: Props) {
  const { freeTimeUnits, timeCapacity } = player
  const ratio = timeCapacity > 0 ? Math.min(freeTimeUnits / timeCapacity, 1) : 0
  const pct = Math.round(ratio * 100)
  const color = timeColor(ratio)

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between text-[14px]">
        <span className="font-semibold">Free time</span>
        <span className="money" style={{ color }}>{freeTimeUnits} of {timeCapacity}h</span>
      </div>
      <div className="track h-2"><div className="track-fill" style={{ width: `${pct}%`, background: color }} /></div>
      <p className="mt-1.5 text-[13px] text-fog">Spend it to negotiate expenses. You get more as you change quadrant.{player.venture && player.venture.hoursHeld > 0 && ` ${player.venture.name} ties up ${player.venture.hoursHeld}h until it runs without you.`}</p>
    </div>
  )
}
