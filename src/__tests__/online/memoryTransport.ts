import type { Link, Transport } from '../../online/transport'

/** Rooms inside one process. Messages arrive at once, as JSON, like on a real line. */
export function memoryTransport() {
  const rooms = new Map<string, { onLink: (link: Link) => void; onTaken: () => void }>()
  const lines: { stop: () => void; cut: () => void }[] = []

  const pair = (): [Link, Link] => {
    const on = [{ msg: [] as ((m: unknown) => void)[], close: [] as (() => void)[] }, { msg: [] as ((m: unknown) => void)[], close: [] as (() => void)[] }]
    let open = true
    let told = false
    const stop = () => { open = false }
    const cut = () => { stop(); if (!told) { told = true; on.forEach((s) => s.close.forEach((h) => h())) } }
    lines.push({ stop, cut })
    const side = (i: 0 | 1): Link => ({
      send: (m) => { if (open) { const text = JSON.stringify(m); on[1 - i].msg.forEach((h) => h(JSON.parse(text))) } },
      close: cut,
      onMessage: (h) => { on[i].msg.push(h) },
      onClose: (h) => { on[i].close.push(h) },
    })
    return [side(0), side(1)]
  }

  const transport: Transport = {
    listen: async (code, onLink, onTaken) => {
      if (rooms.has(code)) throw 'taken'
      const mine = { onLink, onTaken }
      rooms.set(code, mine)
      return { close: () => { if (rooms.get(code) === mine) rooms.delete(code) } }
    },
    connect: async (code) => {
      const room = rooms.get(code)
      if (!room) throw 'not_found'
      const [a, b] = pair()
      room.onLink(a)
      return b
    },
  }
  // Every line goes dead before anyone notices, so nobody can pass on the news.
  const cutAll = () => { lines.forEach((l) => l.stop()); lines.forEach((l) => l.cut()) }
  /** The host's device loses its connection. Returns what happens when it finds it again. */
  const loseHost = (code: string) => {
    const lost = rooms.get(code)!
    rooms.delete(code)
    cutAll()
    return () => { if (rooms.has(code)) lost.onTaken(); else rooms.set(code, lost) }
  }
  return { transport, cutAll, loseHost, rooms }
}
