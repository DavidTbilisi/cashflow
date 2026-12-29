import { usePwaStore } from '../../pwa'

/** Offers a newer version. Shown only outside a game, because switching reloads the page. */
export function UpdateNotice() {
  const { updateReady, update } = usePwaStore()
  if (!updateReady) return null
  return (
    <div role="status" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 bg-forest px-4 py-2.5 text-[15px] text-on-forest">
      <p>A new version of the game is ready.</p>
      <button onClick={update} className="btn btn-primary btn-sm">Update now</button>
    </div>
  )
}
