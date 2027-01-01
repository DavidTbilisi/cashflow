import type { GameState } from '../domain/entities/types'
import type { TurnAction } from '../store/gameStore'
import { mayAct } from '../domain/rules/trading'
import {
  checkAction, cleanProfile, nextHosts, shareGame, MAX_PLAYERS, PROTOCOL,
  type GuestMessage, type HostMessage, type Profile, type RoomPhase, type Seat,
} from './protocol'
import type { Link, Listener, Transport } from './transport'

export const SEAT_COLORS = ['#CED9FB', '#F5CA7B', '#F2B8A2', '#C9B8E8']
export const PING_EVERY = 4_000
/** No word for this long means the other side is gone. */
export const SILENT_AFTER = 14_000

/** What the host needs from the game: read it, run a checked action, take a player out. */
export interface GamePort {
  get: () => GameState | null
  start: (seats: Seat[]) => void
  run: (name: TurnAction, args: unknown[]) => void
  remove: (playerId: string) => void
}

/** Enough to open the same room again: after the host's page reloads, or on another player's device. */
export interface RoomRecord {
  code: string
  phase: RoomPhase
  seats: Seat[]
  tokens: Record<string, string>
  game: GameState | null
  savedAt: number
}

interface Guest { link: Link; seatId: string | null; token: string; heard: number }

/** Seat i always plays player i. */
export const playerIdFor = (seats: Seat[], seatId: string) => `p${seats.findIndex((s) => s.id === seatId)}`

/** Runs the room: seats people, checks what they do on their turn, and shows everyone the result. */
export class RoomHost {
  seats: Seat[]
  phase: RoomPhase = 'lobby'
  private tokens: Record<string, string> = {}
  private guests = new Set<Guest>()
  private listener: Listener | null = null
  private timer: ReturnType<typeof setInterval> | null = null
  private rev = 0
  private readonly hostSeat: string
  private nextSeat = 1

  constructor(
    readonly code: string,
    private game: GamePort,
    private onChange: () => void,
    from: Profile | RoomRecord,
  ) {
    if ('code' in from) {
      this.phase = from.phase
      this.tokens = from.tokens
      this.seats = from.seats.map((s) => ({ ...s, connected: s.isHost }))
      this.nextSeat = Math.max(...from.seats.map((s) => Number(s.id.slice(1)))) + 1
    } else {
      this.seats = [{ ...cleanProfile(from, 'Host'), id: 's0', color: SEAT_COLORS[0], connected: true, isHost: true }]
    }
    this.hostSeat = this.seats.find((s) => s.isHost)!.id
  }

  /** `onTaken`: another player became the host while this device was out of touch. */
  async open(transport: Transport, onTaken: () => void) {
    this.listener = await transport.listen(this.code, (link) => this.welcome(link), onTaken)
    this.timer = setInterval(() => this.checkGuests(), PING_EVERY)
  }

  record(): RoomRecord {
    return { code: this.code, phase: this.phase, seats: this.seats, tokens: this.tokens, game: this.game.get(), savedAt: Date.now() }
  }

  // ── What the host does ─────────────────────────────────────────────────────

  setProfile(profile: Profile) {
    this.updateSeat(this.hostSeat, cleanProfile(profile, 'Host'))
  }

  start() {
    if (this.phase !== 'lobby' || this.seats.length < 2) return
    this.phase = 'playing'
    this.game.start(this.seats)
    this.changed()
    this.shareGame()
  }

  /** Back to the waiting room with the same people. Anyone who has gone gives up their seat. */
  backToLobby() {
    this.phase = 'lobby'
    this.seats = this.seats.filter((s) => s.connected)
    this.changed()
  }

  removeSeat(seatId: string) {
    const guest = this.guestAt(seatId)
    if (guest) {
      this.send(guest, { t: 'refused', reason: 'removed' })
      this.guests.delete(guest)
      guest.link.close()
    }
    this.vacate(seatId)
  }

  close() {
    for (const g of this.guests) this.send(g, { t: 'refused', reason: 'closed' })
    this.disband()
  }

  /** Leave the game and let the next player host it. False when nobody is here to. */
  handOver(): boolean {
    const next = nextHosts(this.seats, this.game.get())[0]
    const guest = next && this.guestAt(next.id)
    if (!guest) return false
    this.game.remove(playerIdFor(this.seats, this.hostSeat))
    this.send(guest, { t: 'next' })
    this.disband()
    return true
  }

  /** Hang up without ending the room: guests look for whoever hosts it next. */
  disband() {
    for (const g of this.guests) g.link.close()
    this.guests.clear()
    if (this.timer) clearInterval(this.timer)
    this.listener?.close()
  }

  /** Call after every change to the game. */
  shareGame() {
    this.rev++
    for (const g of this.guests) this.sendGame(g)
  }

  // ── What guests do ─────────────────────────────────────────────────────────

  private welcome(link: Link) {
    const guest: Guest = { link, seatId: null, token: '', heard: Date.now() }
    this.guests.add(guest)
    link.onMessage((m) => {
      guest.heard = Date.now()
      if (this.guests.has(guest)) this.handle(guest, m as GuestMessage)
    })
    link.onClose(() => this.lost(guest))
  }

  private handle(guest: Guest, m: GuestMessage) {
    switch (m?.t) {
      case 'hello': {
        if (m.v !== PROTOCOL) return this.refuse(guest, 'version')
        if (typeof m.token !== 'string' || m.token.length < 8 || guest.seatId) return
        guest.token = m.token
        const known = this.seats.find((s) => this.tokens[s.id] === m.token)
        if (known) return this.seat(guest, known.id)
        // After a change of host nobody's token is known yet, so go by the seat they had.
        const had = this.seats.find((s) => s.id === m.seat)
        if (had && !had.connected && !this.tokens[had.id]) return this.seat(guest, had.id)
        if (this.phase === 'playing') return this.sendRoom(guest) // they can pick up an empty seat
        if (this.seats.length >= MAX_PLAYERS) return this.refuse(guest, 'full')
        const id = `s${this.nextSeat++}`
        const color = SEAT_COLORS.find((c) => !this.seats.some((s) => s.color === c))!
        this.seats = [...this.seats, { ...cleanProfile(m.profile, `Player ${this.seats.length + 1}`), id, color, connected: true, isHost: false }]
        return this.seat(guest, id)
      }
      case 'claim': {
        const seat = this.seats.find((s) => s.id === m.seatId)
        if (guest.token && !guest.seatId && seat && !seat.connected && !this.isOut(seat.id)) this.seat(guest, seat.id)
        else this.sendRoom(guest)
        return
      }
      case 'profile':
        if (guest.seatId && this.phase === 'lobby') this.updateSeat(guest.seatId, cleanProfile(m.profile, 'Player'))
        return
      case 'act': {
        const game = this.game.get()
        const allowed = game && guest.seatId && mayAct(game, playerIdFor(this.seats, guest.seatId), m.name)
        // An action based on an older table (a double tap, say) is dropped; they get the current one.
        const args = allowed && m.rev === this.rev ? checkAction(game, m.name, m.args) : null
        if (args) this.game.run(m.name, args)
        else if (game) this.sendGame(guest)
        return
      }
      case 'bye': {
        const { seatId } = guest
        this.guests.delete(guest)
        guest.link.close()
        if (seatId) this.vacate(seatId)
        return
      }
    }
  }

  private seat(guest: Guest, seatId: string) {
    // The same player on a new connection replaces the old one.
    const old = this.guestAt(seatId)
    if (old && old !== guest) {
      this.guests.delete(old)
      old.link.close()
    }
    guest.seatId = seatId
    this.tokens = { ...this.tokens, [seatId]: guest.token }
    this.updateSeat(seatId, { connected: true })
    this.sendGame(guest)
  }

  private lost(guest: Guest) {
    if (!this.guests.delete(guest) || !guest.seatId) return
    if (this.phase === 'lobby') this.vacate(guest.seatId)
    else this.updateSeat(guest.seatId, { connected: false })
  }

  /** Free a seat: in the waiting room it disappears, in a game that player is out. */
  private vacate(seatId: string) {
    if (seatId === this.hostSeat || !this.seats.some((s) => s.id === seatId)) return
    if (this.phase === 'lobby') {
      this.seats = this.seats.filter((s) => s.id !== seatId)
      this.changed()
      return
    }
    this.updateSeat(seatId, { connected: false })
    this.game.remove(playerIdFor(this.seats, seatId))
  }

  private checkGuests() {
    for (const g of [...this.guests]) {
      if (Date.now() - g.heard > SILENT_AFTER) {
        g.link.close()
        this.lost(g)
      } else this.send(g, { t: 'ping' })
    }
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private isOut(seatId: string) {
    return !!this.game.get()?.players.find((p) => p.id === playerIdFor(this.seats, seatId))?.out
  }

  private guestAt(seatId: string) {
    return [...this.guests].find((g) => g.seatId === seatId)
  }

  private updateSeat(seatId: string, patch: Partial<Seat>) {
    this.seats = this.seats.map((s) => (s.id === seatId ? { ...s, ...patch } : s))
    this.changed()
  }

  private changed() {
    for (const g of this.guests) if (g.token) this.sendRoom(g)
    this.onChange()
  }

  private refuse(guest: Guest, reason: 'full' | 'version') {
    this.send(guest, { t: 'refused', reason })
    this.guests.delete(guest)
    guest.link.close()
  }

  private send(guest: Guest, m: HostMessage) {
    guest.link.send(m)
  }

  private sendRoom(guest: Guest) {
    this.send(guest, { t: 'room', you: guest.seatId, phase: this.phase, seats: this.seats })
  }

  private sendGame(guest: Guest) {
    const game = this.game.get()
    if (game && guest.seatId && this.phase === 'playing') this.send(guest, { t: 'game', rev: this.rev, game: shareGame(game) })
  }
}
