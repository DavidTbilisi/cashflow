import type { MouseEvent } from 'react'
import { useGameStore } from '../../store/gameStore'
import { useUIStore, type GameView } from '../../store/uiStore'
import { useDiscoveryStore, discoveredCount } from '../../store/discoveryStore'
import { PRINCIPLES } from '../../domain/data/principles'
import { gameTime } from '../../domain/rules/profitFirst'
import { ThemeButton } from '../ui/ThemeButton'
import { PlayerAvatar } from '../players/PlayerAvatar'

const TABS: { view: GameView; label: string; short: string; icon: string }[] = [
  { view: 'table', label: 'Table', short: 'Table', icon: 'M4 4h16v16H4zM9 9h6v6H9z' },
  { view: 'sheet', label: 'Financial sheet', short: 'Finances', icon: 'M5 20V10M12 20V4M19 20v-7' },
  { view: 'codex', label: 'Wealth Codex', short: 'Codex', icon: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11' },
]

/** Opens a page. A mouse click also drops focus, so Enter goes back to playing the turn. */
function useOpenTab() {
  const setGameView = useUIStore((s) => s.setGameView)
  return (view: GameView) => (e: MouseEvent<HTMLButtonElement>) => {
    if (e.detail > 0) e.currentTarget.blur()
    setGameView(view)
  }
}

/** `onMenu` leaves the game for the main menu. Left out, there is no button. */
export function TopBar({ onMenu }: { onMenu?: () => void }) {
  const game = useGameStore((s) => s.game)
  const view = useUIStore((s) => s.gameView)
  const found = useDiscoveryStore((s) => discoveredCount(s.discovered))
  const openTab = useOpenTab()
  if (!game) return null

  const current = game.players[game.currentPlayerIndex]
  const clock = gameTime(game.round)
  const turn = String(game.turn).padStart(2, '0')

  return (
    <header
      className="flex h-16 flex-shrink-0 items-center justify-between gap-2 border-b border-rim bg-card px-4 md:gap-4 lg:h-[76px] lg:px-[22px]"
    >
      <span className="display whitespace-nowrap text-[24px] md:text-[30px] lg:text-[42px]">Freedom Street</span>

      <nav aria-label="Game pages" className="hidden h-full items-stretch gap-5 whitespace-nowrap md:flex lg:gap-8">
        {TABS.map((t) => {
          const active = view === t.view
          return (
            <button
              key={t.view}
              onClick={openTab(t.view)}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-2 border-b-[3px] pt-[3px] text-[15px] transition-colors hover:text-snow ${
                active ? 'border-pine font-semibold text-snow' : 'border-transparent font-medium text-fog'
              }`}
            >
              {t.label}
              {t.view === 'codex' && (
                <span className="pill" title="Principles discovered in play">{found} / {PRINCIPLES.length}</span>
              )}
            </button>
          )
        })}
      </nav>

      <div className="flex items-center gap-2 md:gap-3 lg:gap-5">
        <span
          className="label-mono hidden text-right !text-fog xl:block"
          title={`Round ${game.round}. Each round is one month.`}
        >
          Turn {turn} / {game.players.length} {game.players.length === 1 ? 'player' : 'players'}
          <span className="block normal-case">Year {clock.year} · Q{clock.quarter} · Month {clock.monthOfYear}</span>
        </span>
        <span className="pill hidden whitespace-nowrap lg:inline-flex xl:hidden">Turn {turn}</span>
        <span className="flex items-center gap-2.5">
          <PlayerAvatar player={current} size={36} active />
          <span className="hidden max-w-[120px] truncate text-[15px] font-semibold lg:block">{current.name}</span>
        </span>
        <ThemeButton />
        {onMenu && <button onClick={onMenu} className="btn btn-outline btn-sm whitespace-nowrap">Main menu</button>}
      </div>
    </header>
  )
}

/** Phone navigation: the same pages as the header tabs, along the bottom edge. */
export function MobileTabBar() {
  const view = useUIStore((s) => s.gameView)
  const openTab = useOpenTab()
  return (
    <nav
      aria-label="Game pages"
      className="flex flex-shrink-0 border-t border-rim bg-card md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {TABS.map((t) => {
        const active = view === t.view
        return (
          <button
            key={t.view}
            onClick={openTab(t.view)}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-[58px] flex-1 flex-col items-center justify-center gap-1 text-[12px] ${
              active ? 'font-semibold text-pine' : 'font-medium text-fog'
            }`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
              <path d={t.icon} />
            </svg>
            {t.short}
          </button>
        )
      })}
    </nav>
  )
}
