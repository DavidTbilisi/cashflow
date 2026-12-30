import type { DataConnection, Peer as PeerType } from 'peerjs'

/** One open line between two browsers. */
export interface Link {
  send: (message: unknown) => void
  close: () => void
  onMessage: (handler: (message: unknown) => void) => void
  onClose: (handler: () => void) => void
}

/** A host waiting for guests under a room code. */
export interface Listener {
  close: () => void
}

/** `offline`: no introduction server. `blocked`: introduced, but the two devices can't reach each other. */
export type ConnectError = 'not_found' | 'taken' | 'offline' | 'blocked'

/** How browsers reach each other. Tests swap in one that stays in memory. */
export interface Transport {
  /**
   * Rejects with a ConnectError. Only one browser can hold a code at a time, which is what
   * keeps a room to one host. `onTaken`: we lost touch, and someone else holds the code now.
   */
  listen: (code: string, onLink: (link: Link) => void, onTaken: () => void) => Promise<Listener>
  /** Rejects with a ConnectError. */
  connect: (code: string) => Promise<Link>
}

const peerId = (code: string) => `freedom-street-${code}`
const CONNECT_TIMEOUT = 15_000

const toError = (e: unknown): ConnectError => {
  const type = (e as { type?: string })?.type
  return type === 'peer-unavailable' ? 'not_found' : type === 'unavailable-id' ? 'taken' : 'offline'
}

function wrap(conn: DataConnection, onDone?: () => void): Link {
  let closed = false
  const closeHandlers: (() => void)[] = []
  const finish = () => {
    if (closed) return
    closed = true
    closeHandlers.forEach((h) => h())
    onDone?.()
  }
  conn.on('close', finish)
  conn.on('error', finish)
  return {
    // Sent as text: it survives every browser's serializer, and PeerJS splits long messages.
    send: (m) => { if (conn.open) conn.send(JSON.stringify(m)) },
    // Give a last message (such as "room closed") a moment to leave before hanging up.
    close: () => { setTimeout(() => { conn.close(); finish() }, 200) },
    onMessage: (h) => {
      conn.on('data', (d) => {
        try { h(JSON.parse(d as string)) } catch { /* not one of ours */ }
      })
    },
    onClose: (h) => { closeHandlers.push(h) },
  }
}

/** Direct browser-to-browser connections. PeerJS's public server only introduces the two sides. */
export const peerTransport: Transport = {
  listen: async (code, onLink, onTaken) => {
    const { Peer } = await import('peerjs')
    return new Promise((resolve, reject) => {
      const peer: PeerType = new Peer(peerId(code))
      let ready = false
      peer.on('open', () => { ready = true; resolve({ close: () => setTimeout(() => peer.destroy(), 300) }) })
      peer.on('connection', (conn) => conn.on('open', () => onLink(wrap(conn))))
      // Losing the introduction server doesn't drop anyone already here, but newcomers need it.
      peer.on('disconnected', () => {
        if (ready) setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect() }, 2000)
      })
      peer.on('error', (e) => {
        if (!ready) { peer.destroy(); reject(toError(e)) }
        else if (toError(e) === 'taken') { peer.destroy(); onTaken() }
      })
    })
  },

  connect: async (code) => {
    const { Peer } = await import('peerjs')
    return new Promise((resolve, reject) => {
      const peer: PeerType = new Peer()
      let connected = false
      let introduced = false
      const fail = (reason: ConnectError) => {
        // A host who opens the room while we knock can answer before a late "nobody there" arrives.
        // Once connected, the introduction server's errors no longer matter.
        if (connected) return
        clearTimeout(timer)
        peer.destroy()
        reject(reason)
      }
      const timer = setTimeout(() => fail(introduced ? 'blocked' : 'offline'), CONNECT_TIMEOUT)
      peer.on('error', (e) => fail(toError(e)))
      peer.on('open', () => {
        introduced = true
        const conn = peer.connect(peerId(code), { reliable: true })
        conn.on('open', () => {
          connected = true
          clearTimeout(timer)
          resolve(wrap(conn, () => peer.destroy()))
        })
      })
    })
  },
}
