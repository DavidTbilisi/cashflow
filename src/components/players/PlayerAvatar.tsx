import type { PlayerState } from '../../domain/entities/types'

interface Props {
  player: Pick<PlayerState, 'name' | 'color'>
  size?: number
  /** The player whose turn it is always wears the lime marker. */
  active?: boolean
}

/** "Player 2" → "2", "Maya" → "M": default names would otherwise all read "P". */
const initial = (name: string) => name.trim().match(/^player\s*(\d)$/i)?.[1] ?? (name.trim().charAt(0).toUpperCase() || '?')

export function PlayerAvatar({ player, size = 28, active = false }: Props) {
  return (
    <span
      title={player.name}
      className="inline-flex flex-shrink-0 items-center justify-center rounded-full font-semibold leading-none text-on-lime"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(9, Math.round(size * 0.42)),
        background: active ? 'var(--color-lime)' : player.color,
      }}
    >
      {initial(player.name)}
    </span>
  )
}
