import { useState } from 'react'
import { useGameStore } from '../../store/gameStore'
import { useUIStore } from '../../store/uiStore'
import { useRoomStore } from '../../online/roomStore'
import { useTurn } from '../../online/useTurn'
import { OFFERS_PER_TURN, afterTrade, tradePartners, tradeProblem } from '../../domain/rules/trading'
import type { Asset, PlayerState } from '../../domain/entities/types'
import { formatCurrency } from '../../utils/currency'
import { KbdHint } from '../ui/KbdHint'
import { useShortcutBadge } from '../../hooks/useGameShortcuts'
import { Actions, DecisionPanel, DecisionText, Impact } from './DecisionPanel'

/** Who the current player can trade with, leaving out friends who have lost their connection. */
function usePartners(): PlayerState[] {
  const game = useGameStore((s) => s.game)
  const { online } = useTurn()
  const seats = useRoomStore((s) => s.seats)
  if (!game) return []
  return tradePartners(game).filter((p) => !online || seats[game.players.indexOf(p)]?.connected)
}

/** Opens the trade page. Shows nothing when there is nobody, or nothing, to trade. */
export function TradeButton() {
  const open = useUIStore((s) => s.openModal)
  const badge = useShortcutBadge('trade')
  if (usePartners().length === 0) return null
  return <button onClick={() => open('trade')} className="btn btn-outline w-full">Offer a trade{badge && <KbdHint k={badge} />}</button>
}

function assetFacts(a: Asset): string {
  const monthly = a.monthlyPassiveIncome - a.monthlyExpense
  return [
    monthly > 0 ? `Earns ${formatCurrency(monthly)} a month` : monthly < 0 ? `Costs ${formatCurrency(-monthly)} a month` : 'No monthly income',
    a.shares && `${a.shares} shares`,
    `first bought for ${formatCurrency(a.purchasePrice)}`,
    a.liabilityAmount > 0 && `${formatCurrency(a.liabilityAmount)} owed on it`,
  ].filter(Boolean).join(' · ')
}

function PickAssets({ legend, owner, picked, onToggle }: { legend: string; owner: PlayerState; picked: string[]; onToggle: (id: string) => void }) {
  return (
    <fieldset className="mt-4">
      <legend className="label-mono mb-2">{legend}</legend>
      {owner.finances.assets.length === 0 && <p className="text-[13px] text-fog">No assets yet.</p>}
      <div className="flex max-h-[240px] flex-col gap-1.5 overflow-y-auto">
        {owner.finances.assets.map((a) => (
          <label key={a.id} className="flex cursor-pointer items-start gap-3 rounded-[10px] border border-wire bg-card p-3 hover:border-pine has-checked:border-pine has-checked:bg-sage">
            <input type="checkbox" checked={picked.includes(a.id)} onChange={() => onToggle(a.id)} className="mt-1 size-4 flex-shrink-0 accent-pine" />
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold">{a.name}</span>
              <span className="block text-[13px] leading-snug text-fog">{assetFacts(a)}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

const toggled = (list: string[], id: string) => list.includes(id) ? list.filter((x) => x !== id) : [...list, id]

// ── Put an offer together ────────────────────────────────────────────────────
export function TradeBuilder() {
  const game = useGameStore((s) => s.game)
  const offerTrade = useGameStore((s) => s.offerTrade)
  const close = useUIStore((s) => s.closeModal)
  const partners = usePartners()
  const dismissBadge = useShortcutBadge('dismiss')
  const [chosen, setChosen] = useState<string | null>(null)
  const [give, setGive] = useState<string[]>([])
  const [get, setGet] = useState<string[]>([])
  const [amount, setAmount] = useState('')
  const [asking, setAsking] = useState(false)
  const partner = partners.find((p) => p.id === chosen) ?? partners[0]
  if (!game) return null
  if (!partner) {
    return (
      <DecisionPanel label="Trade" title="Nobody to trade with">
        <DecisionText>The other player lost connection.</DecisionText>
        <Actions><button onClick={close} className="btn btn-outline w-full">Back</button></Actions>
      </DecisionPanel>
    )
  }

  const me = game.players[game.currentPlayerIndex]
  const sum = Math.floor(Math.abs(Number(amount) || 0))
  const offer = { to: partner.id, give, get, cash: asking ? -sum : sum }
  const started = give.length + get.length + sum > 0
  const problem = tradeProblem(game, offer)
  const left = OFFERS_PER_TURN - (game.offersMade ?? 0)

  return (
    <DecisionPanel label="Trade" title={`Trade with ${partner.name}`}>
      <DecisionText>
        Swap assets, buy one or sell one. A loan on an asset goes with it. {partner.name} can say no.
      </DecisionText>
      {partners.length > 1 && (
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Trade with">
          {partners.map((p) => (
            <button
              key={p.id}
              aria-pressed={p === partner}
              onClick={() => { setChosen(p.id); setGet([]) }}
              className={`btn btn-sm ${p === partner ? 'btn-dark' : 'btn-outline'}`}
            >
              {p.name}
            </button>
          ))}
        </div>
      )}
      <PickAssets legend="You give" owner={me} picked={give} onToggle={(id) => setGive(toggled(give, id))} />
      <PickAssets legend={`${partner.name} gives`} owner={partner} picked={get} onToggle={(id) => setGet(toggled(get, id))} />

      <fieldset className="mt-4">
        <legend className="label-mono mb-2">Cash</legend>
        <div className="flex flex-wrap gap-2">
          <button aria-pressed={!asking} onClick={() => setAsking(false)} className={`btn btn-sm ${asking ? 'btn-outline' : 'btn-dark'}`}>You pay</button>
          <button aria-pressed={asking} onClick={() => setAsking(true)} className={`btn btn-sm ${asking ? 'btn-dark' : 'btn-outline'}`}>{partner.name} pays</button>
          <input
            type="number" inputMode="numeric" min={0} step={100} placeholder="0" aria-label="Cash in dollars"
            value={amount} onChange={(e) => setAmount(e.target.value)}
            className="field money min-h-[34px] min-w-[110px] flex-1 px-3 text-[15px]"
          />
        </div>
        <p className="mt-1.5 text-[13px] text-fog">
          You have {formatCurrency(me.finances.cashBalance)}. {partner.name} has {formatCurrency(partner.finances.cashBalance)}.
        </p>
      </fieldset>

      {!problem && <Impact heading="If they say yes" before={me} after={afterTrade(me, partner, offer, game.turn)[0]} />}
      {problem && started && <p role="status" className="mt-4 text-[13px] font-medium text-flame">{problem}</p>}
      <Actions>
        <button disabled={!!problem} onClick={() => { offerTrade(offer); close() }} className="btn btn-primary w-full">Send the offer</button>
        <button onClick={close} className="btn btn-outline w-full">Back{dismissBadge && <KbdHint k={dismissBadge} />}</button>
      </Actions>
      <p className="mt-2 text-center text-[13px] text-fog">{left} {left === 1 ? 'offer' : 'offers'} left this turn</p>
    </DecisionPanel>
  )
}

function Side({ heading, assets, cash }: { heading: string; assets: Asset[]; cash: number }) {
  return (
    <div className="mt-4">
      <p className="label-mono mb-2">{heading}</p>
      <ul className="divide-y divide-rim border-y border-rim">
        {cash > 0 && <li className="money py-2 text-[15px]">{formatCurrency(cash)}</li>}
        {assets.map((a) => (
          <li key={a.id} className="py-2">
            <span className="block text-[15px] font-semibold">{a.name}</span>
            <span className="block text-[13px] text-fog">{assetFacts(a)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ── Answer an offer: the one thing a player does outside their own turn ──────
export function TradeAnswer() {
  const game = useGameStore((s) => s.game)
  const answer = useGameStore((s) => s.answerTrade)
  const { online } = useTurn()
  if (!game?.trade) return null
  const { trade } = game
  const from = game.players.find((p) => p.id === trade.from)!
  const to = game.players.find((p) => p.id === trade.to)!
  const pick = (p: PlayerState, ids: string[]) => p.finances.assets.filter((a) => ids.includes(a.id))
  return (
    <DecisionPanel label={online ? 'Trade offer' : `For ${to.name}`} title={`${from.name} offers a trade`}>
      {!online && <DecisionText>This one is {to.name}’s to answer, so hand over the device.</DecisionText>}
      <Side heading="You get" assets={pick(from, trade.give)} cash={trade.cash} />
      <Side heading="You give" assets={pick(to, trade.get)} cash={-trade.cash} />
      <Impact heading="If you accept" before={to} after={afterTrade(from, to, trade, game.turn)[1]} />
      <Actions>
        <button onClick={() => answer(true)} className="btn btn-primary w-full">Accept the trade</button>
        <button onClick={() => answer(false)} className="btn btn-outline w-full">No, thanks</button>
      </Actions>
    </DecisionPanel>
  )
}

/** Shown to the player who made the offer while someone elsewhere, or a computer, thinks about it. */
export function TradeWaiting() {
  const game = useGameStore((s) => s.game)
  const withdraw = useGameStore((s) => s.withdrawTrade)
  const to = game?.players.find((p) => p.id === game.trade?.to)
  if (!to) return null
  return (
    <DecisionPanel label="Trade" title="Offer sent">
      <DecisionText>{to.name} is thinking about it.</DecisionText>
      {to.isHuman && <Actions><button onClick={withdraw} className="btn btn-outline w-full">Take it back</button></Actions>}
    </DecisionPanel>
  )
}
