import { useEffect, type ReactNode } from 'react'
import { MobileTabBar, TopBar } from '../components/layout/TopBar'
import { FinancialSheet } from '../components/financial/FinancialSheet'
import { PositionCard, TurnCard } from '../components/players/PlayerPanel'
import { OpponentsStrip } from '../components/players/OpponentsStrip'
import { CardModal } from '../components/cards/CardModal'
import { NECSTModal } from '../components/cards/NECSTModal'
import { DealChooser, CharityModal, MarketModal, PurchaseModal, RescueModal } from '../components/cards/PromptModals'
import { NeighborhoodBoard } from '../components/board/NeighborhoodBoard'
import { TurnLog } from '../components/board/TurnLog'
import { RoomBar } from '../components/online/RoomBar'
import { WatchingCard } from '../components/online/WatchingCard'
import { useTurn } from '../online/useTurn'
import { useGameStore } from '../store/gameStore'
import { useUIStore } from '../store/uiStore'
import { useComputerTurns } from '../hooks/useComputerTurns'
import { useGameSounds } from '../hooks/useGameSounds'
import { useShortcutEngine, ShortcutsContext } from '../hooks/useGameShortcuts'
import { ShortcutHelp } from '../components/overlays/ShortcutHelp'
import { useTutorialDriver } from '../hooks/useTutorialDriver'
import { TutorialCoach } from '../components/tutorial/TutorialCoach'
import { CodexScreen } from './CodexScreen'
import { usePrincipleDiscovery } from '../hooks/usePrincipleDiscovery'
import { PrincipleToast } from '../components/overlays/PrincipleToast'

/** The decision waiting for the current player, or null when the turn is theirs to continue. */
function useDecision(): ReactNode {
  const phase = useGameStore((s) => s.game?.currentTurnPhase)
  const activeCard = useGameStore((s) => s.game?.activeCard)
  const pendingPurchase = useGameStore((s) => s.game?.pendingPurchase)
  const necstOpen = useUIStore((s) => s.modalOpen === 'necst')
  const closeModal = useUIStore((s) => s.closeModal)
  const { canAct } = useTurn()

  // The test belongs to one card. If that card goes (the host skipped the turn), so does the test.
  useEffect(() => {
    if (!activeCard) closeModal()
  }, [activeCard, closeModal])

  if (!canAct) return null
  if (necstOpen && activeCard) return <NECSTModal />
  if (phase === 'choose_deal') return <DealChooser />
  if (phase === 'charity_prompt') return <CharityModal />
  if (phase === 'market_prompt') return <MarketModal />
  if (phase === 'rescue') return <RescueModal />
  if (pendingPurchase) return <PurchaseModal />
  if (activeCard) return <CardModal key={activeCard.id} card={activeCard} />
  return null
}

export function GameScreen({ onMenu }: { onMenu?: () => void }) {
  const view = useUIStore((s) => s.gameView)
  const codexFocus = useUIStore((s) => s.codexFocus)
  const setGameView = useUIStore((s) => s.setGameView)
  const decision = useDecision()
  const { canAct } = useTurn()

  // Every game opens on the board, whatever page the last one ended on.
  useEffect(() => setGameView('table'), [setGameView])

  useComputerTurns()
  useGameSounds()
  useTutorialDriver()
  usePrincipleDiscovery()
  const shortcuts = useShortcutEngine()

  return (
    <ShortcutsContext.Provider value={shortcuts}>
      <div className="flex h-dvh flex-col overflow-hidden bg-ink">
        <TopBar onMenu={onMenu} />
        <RoomBar />

        {/* Keyed by page so each one opens at its top. */}
        <main key={view === 'sheet' ? 'sheet' : 'table'} className={`min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable] ${view === 'sheet' ? 'bg-page' : ''}`}>
          {view === 'sheet' ? (
            <FinancialSheet />
          ) : (
            <div className="mx-auto grid max-w-[1560px] items-start gap-4 p-3 md:p-[22px] lg:grid-cols-[minmax(0,1fr)_clamp(340px,29vw,418px)]">
              {/* On a phone: position, board, then the action. Beside each other from lg up. */}
              <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-4">
                <NeighborhoodBoard />
                <div className="order-last lg:order-none"><TurnLog /></div>
              </div>
              <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-4">
                {decision ?? (
                  <>
                    <div className="order-first lg:order-none"><PositionCard /></div>
                    {canAct ? <TurnCard /> : <WatchingCard />}
                    <OpponentsStrip />
                  </>
                )}
              </div>
            </div>
          )}
        </main>

        <MobileTabBar />

        {view === 'codex' && (
          <div className="fixed inset-0 z-50">
            <CodexScreen onBack={() => setGameView('table')} backLabel="Back to game" focusId={codexFocus} />
          </div>
        )}

        <PrincipleToast />
        <ShortcutHelp />
        <TutorialCoach />
      </div>
    </ShortcutsContext.Provider>
  )
}
