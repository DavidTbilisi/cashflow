import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { useDiscoveryStore } from '../../store/discoveryStore'
import { useUIStore } from '../../store/uiStore'
import { principleById } from '../../domain/data/principles'

/**
 * Bottom-left stack of "principle discovered" toasts. Each appears when a new
 * principle is encountered in play, auto-dismisses, and opens the Codex on tap.
 */
export function PrincipleToast() {
  const queue = useDiscoveryStore((s) => s.toastQueue)
  const clearToast = useDiscoveryStore((s) => s.clearToast)
  const openCodex = useUIStore((s) => s.openCodex)

  const shown = queue.slice(0, 3) // cap visible; the rest stagger in as these clear

  return (
    <div className="fixed bottom-[72px] left-3 z-40 flex flex-col gap-2 md:bottom-3" style={{ pointerEvents: 'none' }}>
      <AnimatePresence>
        {shown.map((id) => (
          <ToastItem key={id} id={id} compact={shown.length > 1} onDone={() => clearToast(id)} onOpen={() => { clearToast(id); openCodex(id) }} />
        ))}
      </AnimatePresence>
    </div>
  )
}

/** Toasts linger for 10s, then auto-dismiss (or close immediately via the ✕). */
const TOAST_TTL_MS = 10_000

function ToastItem({ id, compact, onDone, onOpen }: { id: string; /** Name only, so a stack stays small. */ compact: boolean; onDone: () => void; onOpen: () => void }) {
  const p = principleById(id)
  useEffect(() => {
    const t = setTimeout(onDone, TOAST_TTL_MS)
    return () => clearTimeout(t)
  }, [onDone])
  if (!p) return null
  return (
    <motion.div
      initial={{ opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.2 }}
      className="flex w-[300px] items-start gap-2 rounded-[10px] bg-forest p-3.5 text-on-forest shadow-[0_8px_24px_rgba(24,40,34,.22)]"
      style={{ pointerEvents: 'auto' }}
    >
      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className="label-mono block !text-lime">Principle discovered</span>
        <span className="mt-1 block text-[15px] font-semibold leading-tight">{p.name}</span>
        {!compact && <span className="mt-1 block text-[13px] leading-snug text-on-forest-dim">{p.oneLiner}</span>}
      </button>
      <button onClick={onDone} aria-label="Dismiss" title="Dismiss" className="-mr-1.5 -mt-1.5 h-8 w-8 flex-shrink-0 rounded-md text-[15px] hover:bg-white/10">
        ✕
      </button>
    </motion.div>
  )
}
