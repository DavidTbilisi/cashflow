import type { GameState } from '../domain/entities/types'
import type { TurnAction } from '../store/gameStore'
import { argsToSend, restoreGame, PROTOCOL, type GuestMessage, type HostMessage, type Profile, type RefusedReason, type RoomPhase, type Seat } from './protocol'
import { PING_EVERY, SILENT_AFTER } from './host'
import type { ConnectError, Link, Transport } from './transport'

export const RETRY_EVERY = 3_000

export interface GuestEvents {
  onRoom: (room: { you: string | null; phase: RoomPhase; seats: Seat[] }) => void
  onGame: (game: GameState) => void
  /** The line to the host dropped (true) or is back (false). Retrying is automatic. */
  onReconnecting: (reconnecting: boolean) => void
  /** The room is over for this guest. */
  onRefused: (reason: RefusedReason) => void
}

/** A friend's side of the room: shows what the host sends, and asks the host to act. */
export class RoomGuest {
  private link: Link | null = null
  private rev = 0
  private heard = 0
  private done = false
  private ping: ReturnType<typeof setInterval> | null = null
  private retry: ReturnType<typeof setTimeout> | null = null

  constructor(
    readonly code: string,
    private transport: Transport,
    private token: string,
    private profile: Profile,
    private events: GuestEvents,
  ) {}

  /** Rejects with a ConnectError when the room can't be reached the first time. */
  async join() {
    const link = await this.transport.connect(this.code)
    if (this.done) return link.close()
    this.link = link
    this.heard = Date.now()
    link.onMessage((m) => { if (this.link === link) this.handle(m as HostMessage) })
    link.onClose(() => this.dropped(link))
    this.ping ??= setInterval(() => {
      if (!this.link) return
      if (Date.now() - this.heard > SILENT_AFTER) {
        const silent = this.link
        this.dropped(silent)
        silent.close()
      } else this.send({ t: 'ping' })
    }, PING_EVERY)
    this.send({ t: 'hello', v: PROTOCOL, token: this.token, profile: this.profile })
  }

  setProfile(profile: Profile) {
    this.profile = profile
    this.send({ t: 'profile', profile })
  }

  claim(seatId: string) {
    this.send({ t: 'claim', seatId })
  }

  act(name: TurnAction, args: unknown[]) {
    this.send({ t: 'act', rev: this.rev, name, args: argsToSend(name, args) })
  }

  leave() {
    this.send({ t: 'bye' })
    this.stop()
  }

  private stop() {
    this.done = true
    if (this.ping) clearInterval(this.ping)
    if (this.retry) clearTimeout(this.retry)
    this.link?.close()
    this.link = null
  }

  private handle(m: HostMessage) {
    this.heard = Date.now()
    if (m.t === 'room') {
      this.events.onReconnecting(false)
      this.events.onRoom(m)
    } else if (m.t === 'game') {
      this.rev = m.rev
      this.events.onGame(restoreGame(m.game))
    } else if (m.t === 'refused') {
      this.stop()
      this.events.onRefused(m.reason)
    }
  }

  private dropped(link: Link) {
    if (this.done || this.link !== link) return
    this.link = null
    this.events.onReconnecting(true)
    this.tryAgain()
  }

  private tryAgain() {
    this.retry = setTimeout(() => {
      this.join().catch((_: ConnectError) => { if (!this.done) this.tryAgain() })
    }, RETRY_EVERY)
  }

  private send(m: GuestMessage) {
    this.link?.send(m)
  }
}
