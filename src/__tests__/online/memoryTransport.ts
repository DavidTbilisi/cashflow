import type { Link, Transport } from '../../online/transport'

/** Rooms inside one process. Messages arrive at once, as JSON, like on a real line. */
export function memoryTransport() {
  const rooms = new Map<string, (link: Link) => void>()
  const lines: { cut: () => void }[] = []

  const pair = (): [Link, Link] => {
    const on = [{ msg: [] as ((m: unknown) => void)[], close: [] as (() => void)[] }, { msg: [] as ((m: unknown) => void)[], close: [] as (() => void)[] }]
    let open = true
    const cut = () => { if (open) { open = false; on.forEach((s) => s.close.forEach((h) => h())) } }
    lines.push({ cut })
    const side = (i: 0 | 1): Link => ({
      send: (m) => { if (open) { const text = JSON.stringify(m); on[1 - i].msg.forEach((h) => h(JSON.parse(text))) } },
      close: cut,
      onMessage: (h) => { on[i].msg.push(h) },
      onClose: (h) => { on[i].close.push(h) },
    })
    return [side(0), side(1)]
  }

  const transport: Transport = {
    listen: async (code, onLink) => {
      if (rooms.has(code)) throw 'taken'
      rooms.set(code, onLink)
      return { close: () => { rooms.delete(code) } }
    },
    connect: async (code) => {
      const onLink = rooms.get(code)
      if (!onLink) throw 'not_found'
      const [a, b] = pair()
      onLink(a)
      return b
    },
  }
  return { transport, cutAll: () => lines.forEach((l) => l.cut()), rooms }
}
