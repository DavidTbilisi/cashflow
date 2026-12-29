import { useState } from 'react'

/** Opens the phone's share sheet where there is one, otherwise copies the invite link. */
export function InviteButton({ link, className = 'btn btn-primary' }: { link: string; className?: string }) {
  const [said, setSaid] = useState<string | null>(null)

  const invite = async () => {
    const touch = window.matchMedia?.('(pointer: coarse)').matches
    if (touch && navigator.share) {
      try { await navigator.share({ title: 'Freedom Street', text: 'Join my game of Freedom Street', url: link }) } catch { /* closed the sheet */ }
      return
    }
    try {
      await navigator.clipboard.writeText(link)
      setSaid('Link copied')
      setTimeout(() => setSaid(null), 2500)
    } catch {
      window.prompt('Copy this link and send it to your friends:', link)
    }
  }

  return <button onClick={invite} className={className} aria-live="polite">{said ?? 'Invite friends'}</button>
}
