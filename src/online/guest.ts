import type { GameState } from '../domain/entities/types'
import type { TurnAction } from '../store/gameStore'
import { argsToSend, nextHosts, restoreGame, PROTOCOL, type GuestMessage, type HostMessage, type Profile, type RefusedReason, type RoomPhase, type Seat } from './protocol'
import { PING_EVERY, SILENT_AFTER } from './host'
import type { Link, Transport } from './transport'

export const RETRY_EVERY = 3_000
/** How long the host gets to come back before the next player hosts instead. */
export const TAKE_OVER_AFTER = 10_000
/** Each further player waits this much longer, so they don't all try at once. */
export const TAKE_OVER_STEP = 6_000

export interface GuestEvents {
  onRoom: (room: { you: string | null; phase: RoomPhase; seats: Seat[] }) => void
  onGame: (game: GameState) => void
  /** The line to the host dropped (true) or is back (false). Retrying is automatic. */
  onReconnecting: (reconnecting: boolean) => void
  /** The room is over for this guest. */
  onRefused: (reason: RefusedReason) => void
  /** The host is gone and it's this player's turn to try hosting. Resolves true once they do. */
  onHostGone: () => Promise<boolean>
}

/** A friend's side of the room: shows what the host sends, and asks the host to act. */
export class RoomGuest {
  private link: Link | null = null
  private rev = 0
  private heard = 0
  private done = false
  private ping: ReturnType<typeof setInterval> | null = null
  private retry: ReturnType<typeof setTimeout> | null = null
  private seats: Seat[] = []
  private game: GameState | null = null
  /** The host left on purpose and named this player. */
  private isNext = false
  private takeOverAt = Infinity

  constructor(
    readonly code: string,
    private transport: Transport,
    private token: string,
    private profile: Profile,
    private events: GuestEvents,
    private seat: string | null = null,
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
    this.send({ t: 'hello', v: PROTOCOL, token: this.token, profile: this.profile, seat: this.seat })
  }

  /** Come back to a room this device was hosting until someone else took over. */
  rejoin() {
    this.events.onReconnecting(true)
    this.tryAgain()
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

  /** Stop without giving up the seat. */
  stop() {
    this.done = true
    if (this.ping) clearInterval(this.ping)
    if (this.retry) clearTimeout(this.retry)
    this.link?.close()
    this.link = null
  }

  private handle(m: HostMessage) {
    this.heard = Date.now()
    if (m.t === 'room') {
      this.seat = m.you
      this.seats = m.seats
      if (m.phase === 'lobby') this.game = null
      this.isNext = false
      this.events.onReconnecting(false)
      this.events.onRoom(m)
    } else if (m.t === 'game') {
      this.rev = m.rev
      this.game = restoreGame(m.game)
      this.events.onGame(this.game)
    } else if (m.t === 'next') {
      this.isNext = true
    } else if (m.t === 'refused') {
      this.stop()
      this.events.onRefused(m.reason)
    }
  }

  private dropped(link: Link) {
    if (this.done || this.link !== link) return
    this.link = null
    const place = nextHosts(this.seats, this.game).findIndex((s) => s.id === this.seat)
    this.takeOverAt = this.isNext ? 0 : place < 0 ? Infinity : Date.now() + TAKE_OVER_AFTER + place * TAKE_OVER_STEP
    this.events.onReconnecting(true)
    this.tryAgain(this.isNext ? 1000 : RETRY_EVERY)
  }

  private tryAgain(wait = RETRY_EVERY) {
    this.retry = setTimeout(async () => {
      // Safe to try even if the host is back: their room code can't be taken from them.
      if (Date.now() >= this.takeOverAt && await this.events.onHostGone()) return
      if (this.done) return
      try { await this.join() } catch { if (!this.done) this.tryAgain() }
    }, wait)
  }

  private send(m: GuestMessage) {
    this.link?.send(m)
  }
}
