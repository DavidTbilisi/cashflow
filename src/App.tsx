import { useState } from 'react'
import { MainMenuScreen } from './screens/MainMenuScreen'
import { LobbyScreen } from './screens/LobbyScreen'
import { OnlineScreen } from './screens/OnlineScreen'
import { GameScreen } from './screens/GameScreen'
import { ResultsScreen } from './screens/ResultsScreen'
import { HowToPlayScreen } from './screens/HowToPlayScreen'
import { CodexScreen } from './screens/CodexScreen'
import { PlannerScreen } from './screens/PlannerScreen'
import { useGameStore } from './store/gameStore'
import { useTutorialStore } from './store/tutorialStore'
import { useUIStore } from './store/uiStore'
import { STARTING_PROFILES } from './domain/data/startingProfiles'
import { DREAMS } from './domain/data/fastTrack'
import { loadGame } from './utils/persistence'
import { randomSeed } from './utils/randomSeed'
import { initDice } from './domain/services/diceService'
import { readCode } from './online/protocol'
import { UpdateNotice } from './components/ui/UpdateNotice'
import { savedRoom, useRoomStore } from './online/roomStore'

type Screen = 'menu' | 'lobby' | 'online' | 'game' | 'results' | 'howto' | 'codex' | 'planner'

/** The room code when the page was opened from an invite link. */
const invitedTo = () => (location.search.includes('room=') ? readCode(location.search) : null)

export default function App() {
  const [screen, setScreen] = useState<Screen>(() => (invitedTo() ? 'online' : 'menu'))
  const [invited, setInvited] = useState(invitedTo)
  const initGame = useGameStore((s) => s.initGame)
  const gameStatus = useGameStore((s) => s.game?.status)

  const room = useRoomStore((s) => s.role && s.phase)
  const reopenRoom = useRoomStore((s) => s.reopenRoom)

  // An online room decides between the waiting room and the table for everyone in it.
  if (room === 'playing' && gameStatus === 'in_progress' && screen === 'online') setScreen('game')
  if (room === 'lobby' && (screen === 'game' || screen === 'results')) setScreen('online')
  // Someone else has this player's seat, so there is no table to show.
  if (room === 'playing' && !gameStatus && screen === 'game') setScreen('online')
  // Left the room, or the host closed it: the online page says why.
  if (!room && !gameStatus && (screen === 'game' || screen === 'results')) {
    setInvited(null)
    setScreen('online')
  }

  // Auto-navigate to results when game ends
  if ((gameStatus === 'completed_win' || gameStatus === 'completed_fail') && screen === 'game') {
    useTutorialStore.getState().skip()
    setScreen('results')
  }

  const handleContinue = () => {
    const saved = loadGame()
    if (saved) {
      initDice(randomSeed()) // the dice don't pick up where they were, so don't replay old rolls
      useGameStore.setState({ game: saved })
      setScreen('game')
    }
  }

  const handleLeaveGame = () => {
    useGameStore.getState().leaveGame()
    useTutorialStore.getState().skip()
    useUIStore.getState().closeModal()
    setScreen('menu')
  }

  const handleNewGame = () => {
    useTutorialStore.getState().skip()
    setScreen('lobby')
  }

  const handleOnline = () => {
    useTutorialStore.getState().skip()
    setScreen('online')
  }

  const handleStartTutorial = () => {
    // A clean solo Rat Race game; the driver scripts the dice from here.
    initGame([{ name: 'You', color: '#CED9FB', profile: STARTING_PROFILES[0], dreamId: DREAMS[0].id }])
    useTutorialStore.getState().start()
    setScreen('game')
  }

  return (
    <div>
      {screen !== 'game' && screen !== 'results' && !room && <UpdateNotice />}
      {screen === 'menu' && (
        <MainMenuScreen
          onNewGame={handleNewGame}
          onOnline={handleOnline}
          onReopenRoom={savedRoom() ? () => { handleOnline(); void reopenRoom() } : undefined}
          onContinue={handleContinue}
          onTutorial={handleStartTutorial}
          onHowToPlay={() => setScreen('howto')}
          onCodex={() => setScreen('codex')}
          onPlanner={() => setScreen('planner')}
        />
      )}
      {screen === 'howto' && (
        <HowToPlayScreen onBack={() => setScreen('menu')} onStartTutorial={handleStartTutorial} />
      )}
      {screen === 'codex' && <CodexScreen onBack={() => setScreen('menu')} />}
      {screen === 'planner' && <PlannerScreen onBack={() => setScreen('menu')} />}
      {screen === 'lobby' && (
        <LobbyScreen onStart={() => setScreen('game')} onBack={() => setScreen('menu')} />
      )}
      {screen === 'online' && (
        <OnlineScreen invited={invited} onBack={() => { setInvited(null); history.replaceState(null, '', location.pathname); setScreen('menu') }} />
      )}
      {/* Online, the room bar has its own way out. */}
      {screen === 'game' && <GameScreen onMenu={room ? undefined : handleLeaveGame} />}
      {screen === 'results' && (
        <ResultsScreen onPlayAgain={() => setScreen('menu')} />
      )}
    </div>
  )
}
