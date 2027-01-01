import type { ReactNode } from 'react'

interface Props {
  onBack: () => void
  onStartTutorial: () => void
}

const TILES: Array<{ icon: string; name: string; desc: string }> = [
  { icon: '💰', name: 'Paycheck', desc: 'Collect your Monthly Cash Flow each time you land on or pass it.' },
  { icon: '🎯', name: 'Opportunity', desc: 'Draw a Small or Big Deal — your chance to buy income-producing assets.' },
  { icon: '💸', name: 'Expense', desc: 'A lifestyle cost. Needs are mandatory; Wants you can skip.' },
  { icon: '📈', name: 'The Market', desc: 'A buyer appears — sell a matching asset at the offered price.' },
  { icon: '❤️', name: 'Charity', desc: 'Donate 10% of income to roll extra dice on your next turns.' },
  { icon: '👶', name: 'Baby', desc: 'A new child (max 3) adds a recurring monthly expense.' },
  { icon: '📉', name: 'Downsized', desc: 'Pay your total expenses and lose two turns.' },
  { icon: '⚓', name: 'Anchor', desc: 'A Six-Anchor milestone on your path to financial security.' },
]

const CONCEPTS: Array<{ title: string; body: string }> = [
  { title: 'Passive income', body: 'Money your assets earn without your effort — rent, dividends, business profit. Growing it is how you win.' },
  { title: 'The Rat Race', body: 'The inner loop: earn a salary, pay expenses, repeat. You escape the instant your passive income covers your expenses.' },
  { title: 'The Fast Track', body: 'The outer loop you reach after escaping. Buy big businesses and your chosen Dream to win the game.' },
  { title: 'ESBI quadrant', body: 'Employee → Self-employed → Business owner → Investor. Advancing shifts how you earn — from your time to your money.' },
]

const STEPS: Array<[string, string]> = [
  ['Roll and move', 'Roll the die with Space or the Roll button, then move clockwise.'],
  ['Resolve the space', 'Each space brings something: a deal, an expense, a paycheck.'],
  ['Decide', 'Buy the asset, pay the expense, or pass. Watch your cash and cash flow.'],
  ['Trade, if you like', 'On your turn in the Rat Race, offer another player a trade: assets, cash or both. They can say no.'],
  ['Build a venture, if you like', 'In a game on one screen, build a business of your own, one step each turn in the Rat Race. It earns once someone pays, and the income becomes passive once it runs without you.'],
  ['End your turn', 'Press Enter and play passes on.'],
]

export function HowToPlayScreen({ onBack, onStartTutorial }: Props) {
  return (
    <div className="min-h-dvh bg-ink">
      <div className="mx-auto max-w-[760px] px-4 py-8 lg:py-14">
        <button onClick={onBack} className="btn btn-outline btn-sm">Back to menu</button>
        <h1 className="display mt-6 text-[47px] lg:text-[69px]">Escape the Rat Race</h1>
        <p className="mt-3 text-[17px] leading-relaxed text-mist">
          Build enough passive income to cover your monthly expenses. The moment it does, you leave the Rat Race for the
          Fast Track, where you race to buy your Dream.
        </p>

        <Section title="A turn, step by step">
          <ol className="divide-y divide-rim border-y border-rim">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="flex gap-4 py-3.5">
                <span className="display w-7 flex-shrink-0 text-[30px] !text-seafoam">{i + 1}</span>
                <p className="text-[15px] leading-relaxed text-mist"><strong className="block font-semibold text-snow">{title}</strong>{text}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section title="The spaces">
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {TILES.map((tile) => (
              <div key={tile.name} className="flex gap-3">
                <span aria-hidden className="text-[20px] leading-tight">{tile.icon}</span>
                <div>
                  <dt className="text-[15px] font-semibold">{tile.name}</dt>
                  <dd className="text-[14px] leading-relaxed text-fog">{tile.desc}</dd>
                </div>
              </div>
            ))}
          </dl>
        </Section>

        <Section title="Key ideas">
          <dl className="space-y-4">
            {CONCEPTS.map((c) => (
              <div key={c.title}>
                <dt className="text-[15px] font-semibold">{c.title}</dt>
                <dd className="text-[15px] leading-relaxed text-mist">{c.body}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section title="How to win, and lose">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[10px] bg-sage p-4">
              <p className="mb-1 text-[15px] font-semibold text-seafoam">You win</p>
              <p className="text-[14px] leading-relaxed text-mist">
                Reach the Fast Track, then buy your chosen Dream or grow your Cashflow Day income by $50,000. The Fast Track opens when your passive income beats your expenses, or when you have all six Anchors.
              </p>
            </div>
            <div className="rounded-[10px] bg-blush p-4">
              <p className="mb-1 text-[15px] font-semibold text-flame">You lose</p>
              <p className="text-[14px] leading-relaxed text-mist">
                Go bankrupt: out of cash, owing more than you own, and unable to borrow or sell your way out. The bank only lends while your cash flow stays above zero, and pays half of what was put down on an asset, so try selling to another player first. Or end three of your turns in a row in the Rat Race without positive cash flow.
              </p>
            </div>
          </div>
        </Section>

        <button onClick={onStartTutorial} className="btn btn-primary mt-10">Play the tutorial</button>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="display mb-4 text-[34px]">{title}</h2>
      {children}
    </section>
  )
}
