import neighborhood from '../assets/neighborhood.webp'
import { loadGame } from '../utils/persistence'

interface Props {
  onNewGame: () => void
  onOnline: () => void
  /** Set when this device was hosting an online game that can be opened again. */
  onReopenRoom?: () => void
  onContinue: () => void
  onTutorial: () => void
  onHowToPlay: () => void
  onCodex: () => void
}

export function MainMenuScreen({ onNewGame, onOnline, onReopenRoom, onContinue, onTutorial, onHowToPlay, onCodex }: Props) {
  const hasSave = !!loadGame()

  return (
    <div className="grid min-h-dvh bg-ink lg:grid-cols-[minmax(420px,5fr)_7fr]">
      <main className="order-last flex flex-col justify-center px-6 py-10 lg:order-none lg:px-16">
        <h1 className="display text-[72px] lg:text-[112px]">Freedom Street</h1>
        <p className="mt-3 max-w-[400px] text-[18px] leading-relaxed text-mist">
          Buy assets, cover your expenses with passive income and leave the Rat Race.
        </p>

        <div className="mt-9 flex max-w-[340px] flex-col gap-2.5">
          {onReopenRoom && <button onClick={onReopenRoom} className="btn btn-dark w-full">Reopen your online room</button>}
          {hasSave && <button onClick={onContinue} className="btn btn-primary w-full">Continue your game</button>}
          <button onClick={onNewGame} className={`btn w-full ${hasSave ? 'btn-outline' : 'btn-primary'}`}>New game</button>
          <button onClick={onOnline} className="btn btn-outline w-full">Play online with friends</button>
          <button onClick={onTutorial} className="btn btn-outline w-full">Play the tutorial</button>
        </div>

        <div className="mt-6 flex gap-6 text-[15px] font-semibold text-seafoam">
          <button onClick={onHowToPlay} className="min-h-[44px] underline decoration-wire underline-offset-4 hover:decoration-seafoam">How to play</button>
          <button onClick={onCodex} className="min-h-[44px] underline decoration-wire underline-offset-4 hover:decoration-seafoam">Wealth Codex</button>
        </div>
      </main>

      <div className="relative min-h-[240px] overflow-hidden lg:m-5 lg:rounded-[19px]">
        <img
          src={neighborhood}
          alt="Illustrated neighborhood with a corner shop, market stalls, a workshop and houses"
          className="absolute inset-0 h-full w-full object-cover object-[45%_50%]"
        />
      </div>
    </div>
  )
}
