import { motion, AnimatePresence } from 'framer-motion'
import { useTutorialStore } from '../../store/tutorialStore'
import { TUTORIAL_STEPS } from '../../tutorial/tutorialSteps'
import { TutorialSpotlight } from './TutorialSpotlight'

export function TutorialCoach() {
  const active = useTutorialStore((s) => s.active)
  const stepIndex = useTutorialStore((s) => s.stepIndex)
  const next = useTutorialStore((s) => s.next)
  const skip = useTutorialStore((s) => s.skip)

  const step = TUTORIAL_STEPS[stepIndex]
  const isLast = stepIndex === TUTORIAL_STEPS.length - 1
  const isManual = !step?.done

  return (
    <>
      {active && step && <TutorialSpotlight target={step.target} />}
      <AnimatePresence>
        {active && step && (
          <motion.div
            key={step.id}
            // On a phone the buttons to press sit low on the page, so steps that wait
            // for an action put the card at the top instead of over them.
            className={`fixed inset-x-0 z-[56] mx-auto w-[min(360px,calc(100vw-24px))] md:bottom-4 md:top-auto ${
              isManual ? 'bottom-[70px]' : 'top-[72px]'
            }`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
          >
            <div className="panel p-5 shadow-[0_12px_36px_rgba(24,40,34,.28)]">
              <div className="flex items-center justify-between">
                <span className="label-mono">Tutorial {stepIndex + 1} / {TUTORIAL_STEPS.length}</span>
                <button onClick={skip} className="min-h-[32px] text-[13px] font-semibold text-seafoam underline decoration-wire underline-offset-4">
                  Skip tutorial
                </button>
              </div>
              <h3 className="display mt-1.5 text-[28px]">{step.title}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-mist">{step.body}</p>
              <div className="track my-3.5 h-1.5">
                <div className="track-fill bg-pine" style={{ width: `${((stepIndex + 1) / TUTORIAL_STEPS.length) * 100}%` }} />
              </div>
              {isManual ? (
                <button onClick={isLast ? skip : next} className="btn btn-dark w-full">{(step.cta ?? 'Next').replace(' →', '')}</button>
              ) : (
                <p className="flex items-center gap-2.5 text-[14px] font-medium text-seafoam">
                  <span className="tutorial-pulse-dot h-2 w-2 flex-shrink-0 rounded-full bg-seafoam" />
                  {step.waiting ?? 'Complete the action to continue'}
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
