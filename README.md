# Freedom Street

A browser-based, 2D financial-education board game. It implements the official
**CASHFLOW 101** ruleset (escape the *Rat Race*, then win on the *Fast Track*),
layered on top of a custom education system — the **Six Anchors**, the **ESBI**
quadrant progression, and the **NECST** decision test — drawn from personal-finance
study notes (Rich Dad Poor Dad, the CASHFLOW Quadrant, the passive-income ladder).

> Independent, non-commercial learning project. See [License & attribution](#license--attribution).

The full body of ideas behind the game — 50+ principles drawn from *Rich Dad Poor Dad*,
*The Richest Man in Babylon*, *The Psychology of Money*, *The Almanack of Naval*,
*Profit First*, the *Fastlane / Unscripted* books, *The Intelligent Investor*, Bogle, and
*Zero to One* — lives in the in-app **Wealth Codex** (`src/domain/data/principles.ts` +
`src/screens/CodexScreen.tsx`). Each entry maps a principle to exactly where it shows up
in the game (mechanic, card, gauge, or win/lose condition), and cards link back to it.

Crucially, the principles are **played, not just listed**: each one is *discovered* when you
actually meet it in a game — its card surfaces, or your finances demonstrate it (bank a
buffer → *Room for Error*, advance a quadrant → *ESBI*, borrow against an asset → *Good
Debt*). A toast announces each discovery, the top bar shows live `N/54` progress, and the
Codex fills in (locked → unlocked) across games via `localStorage`. Coverage that *every*
principle is reachable in play is enforced by a test (`principleCoverage.test.ts`):
`derivePlayerPrinciples` (`src/domain/services/principleDiscovery.ts`) handles the
state-derived ones; card `principleId`s handle the rest.

Every principle has its own picture (`src/assets/rules/<principle id>.webp`), gray until the
principle is discovered. A new principle needs one too; `principleArt.test.ts` checks that.

The Codex also has 48 **practice decisions** (`src/domain/data/practiceCases.ts` +
`src/screens/PracticeScreen.tsx`): a short situation, two choices and what each one leads to.
They use their own numbers and never change your game, but the choice that shows a principle
at work discovers it too.

## Tech stack

| Concern        | Choice                                  |
| -------------- | --------------------------------------- |
| UI             | React 19 + TypeScript                   |
| Build / dev    | Vite 8                                  |
| Board renderer | PixiJS 8 (WebGL canvas)                 |
| State          | Zustand 5 (`subscribeWithSelector`)     |
| Styling        | Tailwind CSS 4                          |
| Animation      | Framer Motion                           |
| Tests          | Vitest 4 (+ jsdom)                       |
| Package manager| pnpm                                    |

## Getting started

Prerequisites: **Node 20+** and **pnpm 10+** (`corepack enable` will provision the
pinned pnpm version from `package.json`).

```bash
pnpm install      # install dependencies
pnpm dev          # start the dev server (http://localhost:5173)
pnpm build        # type-check (tsc) and produce a production build in dist/
pnpm preview      # serve the production build locally
pnpm test         # run the test suite once
pnpm test:watch   # run tests in watch mode
```

## Project structure

```
src/
├── domain/          # Pure game logic — no UI, fully unit-tested
│   ├── data/        #   board layout, card decks, starting professions, Fast Track data
│   ├── entities/    #   core types (PlayerState, GameState, BoardSpace, Card…)
│   ├── rules/       #   win/anchor/NECST rules
│   └── services/    #   financial calculations, card + dice services
├── store/           # gameStore.ts — Zustand store + turn state machine (dispatch)
├── board/           # PixiJS board: renderer, pawns, tile icons, React↔Pixi bridge
├── components/      # React UI (cards, financial sheet, players, progress, layout, ui)
├── screens/         # MainMenu → Lobby → Game → Results
├── online/          # Rooms: host, guests, messages and the browser-to-browser connection
├── hooks/ · utils/ · animations/
└── __tests__/       # Vitest suites (domain + store)
```

The domain layer is intentionally UI-free and tested in isolation; the turn state
machine lives in `store/gameStore.ts`; and `utils/boardGeometry.ts` is the single
source of truth for board geometry so the renderer and pawns never drift from
game state.

## Gameplay

Each player picks a profession (income, expenses, debts) and a Dream, then takes
turns rolling and moving.

**Rat Race** (inner loop, roll 1 die):

- **Pay Check** — collect your monthly cash flow.
- **Opportunity** — choose a **Small Deal** (≤ $5k) or **Big Deal** (≥ $6k) to invest in.
  The same stock, house or building turns up at different prices, so compare before you buy.
- **The Market** — sell a matching asset at the offered price.
- **Doodad** — an unavoidable one-off expense.
- **Charity** — donate 10% of income to roll extra dice for the next few turns.
- **Downsized** — pay your total expenses and lose turns.
- **Anchor milestones** + decision/build/obstacle **card draws** (the custom layer).
- **Ventures** — businesses and products come with the **NECST test**: one fact for each of the
  five criteria, and you judge which really hold. Going ahead with a weak venture costs you money;
  turning one down is free. The facts change each time (`src/domain/data/ventureFacts.ts`).

Leave the Rat Race once your **passive income exceeds your total expenses**; your
buyout sets your *CASHFLOW Day* income to 100× passive income.

**Fast Track** (outer loop, roll 2 dice):

- **CASHFLOW Day** — collect your (large) day income.
- **Business Investments** — buy to grow your day income.
- **Dreams** — buy your chosen Dream to win.
- **Tax Audit / Lawsuit** — lose half your cash; **Divorce** — lose all of it.

**Your own venture** — in a game on one screen, each player in the Rat Race can build one business from
nothing, one step a turn (`src/domain/rules/ownVenture.ts`). Every stage opens on an event, not a claim:

1. **Judge the idea** with NECST. Its weak spots stay with it: they lower the odds and the income later.
2. **Find someone who pays** ($300 a try). Praise, time and introductions are not customers; cash is.
3. **Open** ($800). It earns, but it is a job: it ties up 2 free hours and moves you from E to S.
4. **Write down the work** ($800), then **let somebody else run it** ($300 a try). When they manage
   without you, the income turns passive, the hours come back, and it counts as a business (S to B).

You can drop a venture at any time; the money spent is gone. Computer players don't build ventures yet.

**Trading** — on your turn, before you roll or before you end it, offer another player a trade:
any mix of assets and cash, with at least one asset in it. Both of you must be in the Rat Race.
A loan moves with its asset, along with the income. You have three offers a turn. It's also a way
out of a bankruptcy. Online, the other player answers on their own device. Computers answer offers
but don't make any, and say how much more they wanted. The rules are in `src/domain/rules/trading.ts`.

### Playing with others

- **Against computers:** *New game*, then *Add a computer* (up to three) and choose its skill. The
  rules for its decisions are in `src/domain/rules/computerPlayer.ts`. *Skip to your turn* plays
  its moves at once. Computers can't join online rooms.
- **On one screen:** *New game*, then *Add a player* (up to four).
- **Each on their own device:** *Play online with friends*, create a room and send the link.
  The browsers connect directly (WebRTC). PeerJS's free public server only introduces them.
  The host's page runs the game. If the host leaves or drops out, the next player's page takes
  over after about ten seconds, under the same room code; a host who comes back rejoins as a
  player. If a host's page reloads, *Reopen your online room* brings everyone back. The code is
  in `src/online/`.

  Without a relay server, some networks (often mobile data, offices and schools) block the direct
  connection. On newer Android versions the browser also needs the *Nearby devices* permission to
  reach a device on the same Wi-Fi. The game explains both when joining fails.

At a shared table a bankrupt player drops out and the others play on. The last one left wins. When
only computers are left, the game ends.

### Installing it

The game is an installable web app. On Android and computers, choose *Install the app* in the
main menu (Chrome or Edge). On an iPhone or iPad, use the browser's Share menu, then *Add to
Home Screen*. After the first visit it also opens and plays offline; only online rooms need a
connection. A new version downloads in the background and waits for *Update now* in the menu, so
it never interrupts a game. The setup is in `vite.config.ts` and `src/pwa.ts`. It runs only in
builds: use `pnpm build` and `pnpm preview` to try it.

### Dark mode

The game follows the device's light or dark setting. *Dark mode* in the main menu, or the sun and
moon button during a game, switches it on this device. The colors are named by role in
`src/index.css`, with one palette for each theme.

### How to win

- Buy your chosen **Dream** on the Fast Track, **or**
- Reach **+$50,000** in CASHFLOW Day income.

The Fast Track opens when your passive income is greater than your expenses, or *(custom path)*
when you have unlocked all **six Anchors** and have some passive income.

### How to lose

- **Bankruptcy** — you end a turn with cash and net worth both below zero. Sealed savings are used
  first. Then you can borrow, as long as the payments leave your cash flow above zero, or sell
  assets to the bank for half their down payment. You lose if neither is enough, or
- **Trapped** — three of your turns in a row end in the Rat Race with monthly cash flow at or below zero.

## Testing

```bash
pnpm test
```

The pure domain logic (financial calculations, win/anchor/NECST rules, card and
dice services) and the store's turn machine are covered by Vitest suites under
`src/__tests__/`.

## License & attribution

Source code is released under the **ISC** license (see `package.json`).

*CASHFLOW®* and *Rich Dad®* are trademarks of their respective owners. This is an
independent educational reimplementation built for learning purposes; it is **not
affiliated with, sponsored by, or endorsed by** Robert Kiyosaki or the Rich Dad
organization. The reference books and rulebook PDFs that informed the design are
copyrighted and are **not** included in this repository.
