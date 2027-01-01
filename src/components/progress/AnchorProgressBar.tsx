import type { PlayerState, AnchorId } from '../../domain/entities/types'
import { Tooltip } from '../ui/Tooltip'
import { ANCHOR_INFO, InfoContent } from '../ui/conceptInfo'

const ANCHORS: { id: AnchorId; icon: string; label: string }[] = [
  { id: 'door',   icon: 'D', label: 'Door' },
  { id: 'scale',  icon: 'Sc', label: 'Scale' },
  { id: 'safe',   icon: 'Sf', label: 'Safe' },
  { id: 'chain',  icon: 'Ch', label: 'Chain' },
  { id: 'engine', icon: 'En', label: 'Engine' },
  { id: 'shield', icon: 'Sh', label: 'Shield' },
]

interface Props { player: PlayerState }

export function AnchorProgressBar({ player }: Props) {
  const completedCount = ANCHORS.filter(({ id }) =>
    player.anchors.find((a) => a.anchorId === id)?.unlocked
  ).length

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between text-[14px]">
        <span className="font-semibold">Six Anchors</span>
        <span className="money">{completedCount} of 6</span>
      </div>
      <div className="grid grid-cols-6 gap-1.5">
        {ANCHORS.map(({ id, icon, label }) => {
          const unlocked = player.anchors.find((a) => a.anchorId === id)?.unlocked ?? false
          return (
            <Tooltip key={id} content={<InfoContent info={ANCHOR_INFO[id]} />}>
              <div className="flex min-w-0 cursor-help flex-col items-center gap-1">
                <span
                  className={`flex h-9 w-full items-center justify-center rounded-[6px] border font-data text-[12px] font-medium ${
                    unlocked ? 'border-pine bg-pine text-card' : 'border-rim bg-ink text-fog'
                  }`}
                >
                  {unlocked ? '✓' : icon}
                </span>
                <span className={`text-[12px] ${unlocked ? 'font-medium text-snow' : 'text-fog'}`}>{label}</span>
              </div>
            </Tooltip>
          )
        })}
      </div>
      {player.boardTrack === 'rat_race' && (
        <p className="mt-2 text-[13px] text-fog">All six open the Fast Track early.</p>
      )}
    </div>
  )
}
