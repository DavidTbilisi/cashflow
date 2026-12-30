import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setTransport, useRoomStore } from '../../online/roomStore'
import { peerTransport, type ConnectError } from '../../online/transport'
import { OnlineScreen } from '../../screens/OnlineScreen'
import { memoryTransport } from './memoryTransport'

/** A stand-in for PeerJS whose events the test fires itself. */
const { peers, FakePeer } = vi.hoisted(() => {
  class FakePeer {
    handlers: Record<string, (x?: unknown) => void> = {}
    on(name: string, h: (x?: unknown) => void) { this.handlers[name] = h }
    connect() { return { on: () => {} } }
    destroy() {}
    constructor() { peers.push(this) }
  }
  const peers: FakePeer[] = []
  return { peers, FakePeer }
})
vi.mock('peerjs', () => ({ Peer: FakePeer }))

const ANNA = { name: 'Anna', job: 0, dreamId: '' }

describe('why a connection failed', () => {
  beforeEach(() => { vi.useFakeTimers(); peers.length = 0 })
  afterEach(() => { vi.useRealTimers() })

  const attempt = async () => {
    const result = peerTransport.connect('ABC234').catch((e: ConnectError) => e)
    await vi.waitFor(() => expect(peers).toHaveLength(1))
    return { result, peer: peers[0] }
  }

  it('is "blocked" when the host was found but never answered', async () => {
    const { result, peer } = await attempt()
    peer.handlers.open()
    await vi.advanceTimersByTimeAsync(15_000)
    expect(await result).toBe('blocked')
  })

  it('is "offline" when even the introduction server stayed silent', async () => {
    const { result } = await attempt()
    await vi.advanceTimersByTimeAsync(15_000)
    expect(await result).toBe('offline')
  })

  it('is "not found" when nobody has that code', async () => {
    const { result, peer } = await attempt()
    peer.handlers.open()
    peer.handlers.error({ type: 'peer-unavailable' })
    expect(await result).toBe('not_found')
  })
})

describe('help on screen', () => {
  let root: Root
  let container: HTMLElement
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    useRoomStore.setState({ error: null })
    container = document.body.appendChild(document.createElement('div'))
    root = createRoot(container)
    act(() => root.render(<OnlineScreen invited="ABC234" onBack={() => {}} />))
  })
  afterEach(() => {
    act(() => { useRoomStore.getState().leave(); root.unmount() })
    container.remove()
  })

  const joinFailing = async (reason: ConnectError) => {
    setTransport({ ...memoryTransport().transport, connect: () => Promise.reject(reason) })
    await act(() => useRoomStore.getState().joinRoom('ABC234', ANNA))
  }

  it('explains Wi-Fi and the Android permission when the devices are blocked', async () => {
    await joinFailing('blocked')
    expect(container.querySelector('[role=alert]')!.textContent).toMatch(/couldn’t reach each other/)
    expect(container.textContent).toMatch(/same Wi-Fi/)
    expect(container.textContent).toMatch(/Nearby devices/)
  })

  it('keeps those tips out of other errors', async () => {
    await joinFailing('offline')
    expect(container.querySelector('[role=alert]')!.textContent).toMatch(/Check your internet connection/)
    expect(container.textContent).not.toMatch(/Nearby devices/)
  })

  it('offers the host the same help in the waiting room', async () => {
    setTransport(memoryTransport().transport)
    await act(() => useRoomStore.getState().createRoom(ANNA))
    expect(container.querySelector('details summary')!.textContent).toBe('Friends can’t join?')
    expect(container.querySelector('details')!.textContent).toMatch(/Nearby devices/)
  })
})
