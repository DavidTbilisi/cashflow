import { useGameStore } from '../../store/gameStore'
import { computeSummary } from '../../domain/services/financialCalc'
import { DREAM_NEUTRALIZE_COST } from '../../domain/services/socialService'
import { rescueLoan, rescueSales } from '../../domain/rules/bankruptcy'
import { DREAMS } from '../../domain/data/fastTrack'
import { formatCurrency } from '../../utils/currency'
import { KbdHint } from '../ui/KbdHint'
import { useShortcutBadge } from '../../hooks/useGameShortcuts'
import { TradeButton } from './TradePanels'
import { Actions, DecisionPanel, DecisionText, Offer, Terms } from './DecisionPanel'

const CHOICE = 'w-full rounded-[10px] border border-wire bg-card p-4 text-left transition-colors hover:border-pine hover:bg-sage'

// ── Opportunity: choose Small Deal or Big Deal ──────────────────────────────
export function DealChooser() {
  const chooseDeal = useGameStore((s) => s.chooseDeal)
  const smallBadge = useShortcutBadge('dealSmall')
  const bigBadge = useShortcutBadge('dealBig')
  return (
    <DecisionPanel label="Opportunity" title="Choose your deal">
      <DecisionText>Which kind of opportunity do you want to draw?</DecisionText>
      <Actions>
        <button onClick={() => chooseDeal('small')} className={CHOICE}>
          <span className="block text-[16px] font-semibold">Small deal{smallBadge && <KbdHint k={smallBadge} />}</span>
          <span className="mt-0.5 block text-[13px] text-fog">Stocks and small real estate, $5,000 or less to get in</span>
        </button>
        <button onClick={() => chooseDeal('big')} className={CHOICE}>
          <span className="block text-[16px] font-semibold">Big deal{bigBadge && <KbdHint k={bigBadge} />}</span>
          <span className="mt-0.5 block text-[13px] text-fog">Apartments and businesses, $6,000 or more to get in</span>
        </button>
      </Actions>
    </DecisionPanel>
  )
}

// ── Charity ─────────────────────────────────────────────────────────────────
export function CharityModal() {
  const game = useGameStore((s) => s.game)
  const accept = useGameStore((s) => s.acceptCharity)
  const decline = useGameStore((s) => s.declineCharity)
  const primaryBadge = useShortcutBadge('primary')
  const dismissBadge = useShortcutBadge('dismiss')
  if (!game) return null
  const player = game.players[game.currentPlayerIndex]
  const tithe = Math.round(computeSummary(player.finances).totalMonthlyIncome * 0.1)
  const short = player.finances.cashBalance < tithe
  return (
    <DecisionPanel label="Charity" title="Give to charity?">
      <DecisionText>
        Donate 10% of your total income{' '}
        {player.boardTrack === 'rat_race'
          ? 'to roll two dice on each of your next 3 turns.'
          : 'to choose how many dice you roll for the rest of the game.'}
      </DecisionText>
      <Terms
        rows={[
          { label: 'Donation', value: formatCurrency(tithe) },
          { label: 'Cash on hand', value: formatCurrency(player.finances.cashBalance), tone: short ? 'var(--color-flame)' : undefined },
        ]}
      />
      <Actions>
        <button onClick={accept} disabled={short} className="btn btn-primary w-full">
          {short ? 'Not enough cash' : `Donate ${formatCurrency(tithe)}`}{!short && primaryBadge && <KbdHint k={primaryBadge} />}
        </button>
        <button onClick={decline} className="btn btn-outline w-full">Decline{dismissBadge && <KbdHint k={dismissBadge} />}</button>
      </Actions>
    </DecisionPanel>
  )
}

// ── The Market: sell a matching asset, or pass ──────────────────────────────
export function MarketModal() {
  const game = useGameStore((s) => s.game)
  const sell = useGameStore((s) => s.sellMarketAsset)
  const pass = useGameStore((s) => s.passMarket)
  const dismissBadge = useShortcutBadge('dismiss')
  if (!game || !game.activeCard) return null
  const { activeCard: card, marketOffer: offers } = game
  const player = game.players[game.currentPlayerIndex]
  return (
    <DecisionPanel label="The market" title={card.title}>
      <DecisionText>{card.description}</DecisionText>
      <Actions>
        {(offers ?? []).map((o) => {
          const owed = player.finances.liabilities.find((l) => l.assetId === o.assetId)?.totalOwed ?? 0
          const asset = player.finances.assets.find((a) => a.id === o.assetId)
          return (
            <button key={o.assetId} onClick={() => sell(o.assetId)} className={CHOICE}>
              <span className="flex items-baseline justify-between gap-3">
                <span className="text-[15px] font-semibold">Sell {o.assetName}</span>
                <span className="money text-[15px] text-seafoam">{formatCurrency(o.salePrice - owed)}</span>
              </span>
              <span className="mt-0.5 block text-[13px] text-fog">
                {formatCurrency(o.salePrice)} offered{owed > 0 && `, less ${formatCurrency(owed)} still owed`}
              </span>
              {asset && (
                <span className="block text-[13px] text-fog">
                  {asset.traded ? 'First bought for' : 'You paid'} {formatCurrency(asset.purchasePrice)}{asset.shares ? ` for ${asset.shares} shares` : ''}
                </span>
              )}
            </button>
          )
        })}
        <button onClick={pass} className="btn btn-outline w-full">Keep and pass{dismissBadge && <KbdHint k={dismissBadge} />}</button>
      </Actions>
    </DecisionPanel>
  )
}

// ── About to go bankrupt: borrow, sell to the bank, or give up ───────────────
export function RescueModal() {
  const game = useGameStore((s) => s.game)
  const borrow = useGameStore((s) => s.takeRescueLoan)
  const sell = useGameStore((s) => s.sellToBank)
  const giveUp = useGameStore((s) => s.giveUp)
  const primaryBadge = useShortcutBadge('primary')
  if (!game) return null
  const player = game.players[game.currentPlayerIndex]
  const loan = rescueLoan(player)
  const sales = rescueSales(player)
  const cashFlow = computeSummary(player.finances).monthlyCashFlow
  return (
    <DecisionPanel label="Out of cash" title="Avoid bankruptcy">
      <DecisionText>
        You are {formatCurrency(-player.finances.cashBalance)} short.{' '}
        {loan > 0
          ? sales.length > 0 ? 'Borrow it, or sell something to the bank.' : 'Borrow it to stay in the game.'
          : 'The bank won’t lend you that much: the payments would use up your cash flow. Sell something instead.'}
      </DecisionText>
      <Terms
        rows={[
          { label: 'Cash on hand', value: formatCurrency(player.finances.cashBalance), tone: 'var(--color-flame)' },
          { label: 'Cash flow a month', value: formatCurrency(cashFlow) },
          ...(loan > 0 ? [{ label: 'Cash flow after borrowing', value: formatCurrency(cashFlow - loan / 10) }] : []),
        ]}
      />
      <Actions>
        {loan > 0 && (
          <button onClick={borrow} className="btn btn-primary w-full">
            Borrow {formatCurrency(loan)}{primaryBadge && <KbdHint k={primaryBadge} />}
          </button>
        )}
        {sales.map((s) => (
          <button key={s.assetId} onClick={() => sell(s.assetId)} className={CHOICE}>
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-[15px] font-semibold">Sell {s.assetName}</span>
              <span className="money text-[15px] text-seafoam">{formatCurrency(s.cash)}</span>
            </span>
            <span className="mt-0.5 block text-[13px] text-fog">
              Half of what was paid down{s.income > 0 && `. You lose ${formatCurrency(s.income)} a month`}
            </span>
          </button>
        ))}
        <TradeButton />
        <button onClick={giveUp} className="btn btn-outline w-full">Go bankrupt</button>
      </Actions>
    </DecisionPanel>
  )
}

// ── Fast Track: buy a business or a Dream ───────────────────────────────────
export function PurchaseModal() {
  const game = useGameStore((s) => s.game)
  const buy = useGameStore((s) => s.buyPending)
  const skip = useGameStore((s) => s.skipPending)
  const neutralize = useGameStore((s) => s.neutralizeDreamMarker)
  const primaryBadge = useShortcutBadge('primary')
  const dismissBadge = useShortcutBadge('dismiss')
  if (!game || !game.pendingPurchase) return null
  const pp = game.pendingPurchase
  const player = game.players[game.currentPlayerIndex]
  const cash = player.finances.cashBalance
  const afford = cash >= pp.cost
  const isDream = pp.kind === 'dream'

  // SC sink: rivals who landed on your Dream inflated its price; pull strings to undo one.
  const dreamId = isDream ? game.boardSpaces.find((s) => s.id === pp.spaceId)?.dreamId : undefined
  const markers = dreamId ? (game.dreamMarkers[dreamId] ?? 0) : 0
  const baseCost = dreamId ? DREAMS.find((d) => d.id === dreamId)?.cost ?? 0 : 0
  const canNeutralize = markers > 0 && player.socialCapital >= DREAM_NEUTRALIZE_COST

  return (
    <DecisionPanel label={isDream ? 'Dream' : 'Business investment'} title={pp.label}>
      <DecisionText>
        {isDream ? 'Buy your Dream and win the game.' : `Adds ${formatCurrency(pp.cashFlow)} to your income every Cashflow Day.`}
      </DecisionText>
      <Terms
        rows={[
          { label: 'Cost', value: formatCurrency(pp.cost), tone: afford ? undefined : 'var(--color-flame)' },
          { label: 'Cash on hand', value: formatCurrency(cash) },
          ...(afford ? [{ label: 'Cash after buying', value: formatCurrency(cash - pp.cost) }] : []),
        ]}
      />

      {isDream && markers > 0 && (
        <Offer
          action={
            <button onClick={neutralize} disabled={!canNeutralize} className="btn btn-outline btn-sm flex-shrink-0">
              Pull strings
            </button>
          }
        >
          Rivals raised this price by {formatCurrency(baseCost * markers)}. Undo one raise for {DREAM_NEUTRALIZE_COST} social capital.
          <span className="block text-fog">You have {player.socialCapital}.</span>
        </Offer>
      )}

      <Actions>
        <button onClick={buy} disabled={!afford} className="btn btn-primary w-full">
          {afford ? (isDream ? 'Buy your Dream' : 'Buy business') : 'Not enough cash'}{afford && primaryBadge && <KbdHint k={primaryBadge} />}
        </button>
        <button onClick={skip} className="btn btn-outline w-full">Skip{dismissBadge && <KbdHint k={dismissBadge} />}</button>
      </Actions>
    </DecisionPanel>
  )
}
