/**
 * Practice decisions: one short case per principle, from the Figma design.
 *
 * Each case stands alone, with its own numbers, and never touches the player's
 * game. One option shows the principle at work (`lesson`); picking it discovers
 * the principle. That is usually the wise choice, but not always: the rat race,
 * lifestyle creep and the debt spiral are learned by watching them happen, so
 * the UI never calls a choice right or wrong.
 */

export interface PracticeOption {
  label: string
  /** What choosing it means, shown before the choice. */
  detail: string
  /** What happens next, shown after the choice. */
  outcome: string
}

export interface PracticeCase {
  /** The principle it teaches (see principles.ts). One case per principle. */
  principleId: string
  situation: string
  options: [PracticeOption, PracticeOption]
  /** Index of the option that shows the principle at work, and so discovers it. */
  lesson: 0 | 1
}

export const PRACTICE_CASES: PracticeCase[] = [
  {
    principleId: 'six-anchors',
    situation:
      'A shop is short on cash and a lender offers expansion money. Your pay covers bills, but the business has no reserve.',
    options: [
      {
        label: 'Fund the reserve first',
        detail: 'Put $200 into the buffer and defer the loan.',
        outcome:
          'You still cover bills and now have $200 for disruptions. Borrowing and expansion can wait until the earlier anchors are secure.',
      },
      {
        label: 'Borrow before saving',
        detail: 'Take on a $300 loan for equipment now.',
        outcome:
          'The shop gains equipment but owes $30 next month. A $120 repair would still have to come from new borrowing.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'passive-income-freedom',
    situation:
      'Household expenses are $600 a month. Your existing assets earn $480 net. You can add a recurring payout or take a one-time bonus.',
    options: [
      {
        label: 'Take the $240 bonus',
        detail: 'Build cash today through extra hours.',
        outcome:
          'Cash increases by $240. The assets still leave $120 of monthly expenses uncovered.',
      },
      {
        label: 'Add $130 in asset income',
        detail: 'Buy into a distribution that nets $130 each month.',
        outcome:
          'Asset income rises to $610 per month, covering the $600 expense bill with $10 left.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'rat-race',
    situation:
      'Your job pays $2,000 each month. Fixed payments and routine spending are $1,950. Next month you can cut one fixed cost or replace your phone on installments.',
    options: [
      {
        label: 'Finance a new phone',
        detail: 'Add a $50 monthly payment.',
        outcome:
          'Payday still brings in $2,000. The full $2,000 is spoken for, so the next month starts with exactly the same dependence on the paycheck.',
      },
      {
        label: 'Cut a fixed cost',
        detail: 'Reduce monthly spending by $100.',
        outcome:
          'You keep $150 each month and can begin building a buffer instead of depending on every dollar of the next paycheck.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'necst-test',
    situation:
      'Two ventures are for sale. A delivery account has one platform and depends on your hours. A repair booking service has business clients, its own scheduling, and documented operations.',
    options: [
      {
        label: 'Buy the delivery account',
        detail: 'Lean on existing platform demand.',
        outcome:
          'The account can generate sales, but the platform controls access and more work needs more of your time.',
      },
      {
        label: 'Choose the repair service',
        detail: 'Buy a system that solves an existing need and can add clients.',
        outcome:
          'You get independent bookings and a repeatable service. Another operator can run it, and growth is less tied to your hours.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'productocracy',
    situation:
      'Customers return because your repair service finishes on time. You have $120 to either improve the service or buy a one-off advert.',
    options: [
      {
        label: 'Improve same-day turnaround',
        detail: 'Spend $120 on testing and a faster handoff.',
        outcome:
          'Repeat bookings rise from 4 to 7 next month. A better service earns additional demand without paying for every visit.',
      },
      {
        label: 'Buy a one-off advert',
        detail: 'Spend $120 on a promoted post.',
        outcome:
          'You get 3 extra first visits this month. Repeat bookings stay at 4 because the service itself is unchanged.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'wealth-is-unseen',
    situation:
      'Two owners receive the same $400 bonus. One wants a visible office upgrade. You can use the money to build a reserve.',
    options: [
      {
        label: 'Buy the showroom upgrade',
        detail: 'Spend $400 now on appearances.',
        outcome:
          'The showroom looks more expensive. Your cash balance is unchanged from before the bonus, and your next bill still needs new income.',
      },
      {
        label: 'Keep the $400',
        detail: 'Put the payment into an unadvertised reserve.',
        outcome:
          'Your workspace looks the same. You have $400 more available when a job pays late.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'reasonable-over-rational',
    situation:
      'A volatile portfolio has a higher modeled return. The reserve you need for orders is $500. You know a sharp drop would make you sell.',
    options: [
      {
        label: 'Choose a mix you can hold',
        detail: 'Keep the reserve and accept a lower modeled return.',
        outcome:
          'A market dip leaves order money available. You can hold the investment through the dip.',
      },
      {
        label: 'Chase the highest modeled return',
        detail: 'Invest the reserve alongside the rest.',
        outcome:
          'The modeled return is higher, but a dip forces you to sell to buy materials.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'volatility-is-a-fee',
    situation:
      'A broad fund you bought for $300 is marked down to $255. Your living costs are already covered and the underlying allocation hasn\'t changed.',
    options: [
      {
        label: 'Sell and leave the market',
        detail: 'Realize the $45 loss.',
        outcome:
          'You get $255 back today. When the fund recovers to $300 in this scenario, you no longer own it.',
      },
      {
        label: 'Hold through the drop',
        detail: 'Use cash for bills and keep the fund.',
        outcome:
          'There is no transaction. In this scenario the fund recovers to $300, while the cost of remaining invested was living with the temporary price drop.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'never-enough',
    situation:
      'Your $600 safety target is met. A leveraged bet could reach $800 or leave just $250. The extra $200 is optional.',
    options: [
      {
        label: 'Keep the safety target intact',
        detail: 'Stop increasing risk once the reserve meets its purpose.',
        outcome:
          'The reserve stays at $600, enough for the planned expenses. A speculative upside was optional.',
      },
      {
        label: 'Risk the reserve for more upside',
        detail: 'Take the leveraged bet.',
        outcome:
          'In the downside case your reserve falls to $250, below the required safety target.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'tails-drive-everything',
    situation:
      'You can back one shop venture with $300 or put $100 each into three experiments. Two ideas break even and one triples its stake.',
    options: [
      {
        label: 'Back one idea',
        detail: 'Put the full $300 behind the first concept.',
        outcome:
          'The first idea breaks even in this run. You get $300 back and miss the outsized result from the third concept.',
      },
      {
        label: 'Spread across three experiments',
        detail: 'Put $100 into each concept.',
        outcome:
          'Two return $100 each and one returns $300. The portfolio returns $500, driven entirely by one outlier.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'getting-vs-staying-wealthy',
    situation:
      'The business has a strong quarter but half its orders come from one buyer. You can keep a reserve or put every dollar into the same customer relationship.',
    options: [
      {
        label: 'Build protection',
        detail: 'Keep $500 liquid even though growth may slow.',
        outcome:
          'The customer misses a payment. Your reserve keeps the shop open through the shortfall.',
      },
      {
        label: 'Go all in again',
        detail: 'Spend the full surplus on the same buyer.',
        outcome:
          'The buyer misses a payment and your cash buffer is gone. Strong prior sales didn\'t protect the business.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'luck-and-risk',
    situation:
      'Two shops quote identical jobs. A street closure cuts one shop\'s traffic while a festival sends visitors to the other.',
    options: [
      {
        label: 'Scale the apparent winner immediately',
        detail: 'Treat the latest sales figures as proof of skill.',
        outcome:
          'The festival ends. The sales advantage disappears, but the expansion bill remains.',
      },
      {
        label: 'Run a comparable test first',
        detail: 'Compare again once both streets are open.',
        outcome:
          'The shops now perform similarly. Your next bet is based on comparable conditions, without paying for a temporary advantage.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'savings-rate',
    situation:
      'Take-home pay is $2,000 and spending is $1,800. A $100 raise arrives. Compare keeping costs steady with raising spending too.',
    options: [
      {
        label: 'Save the whole raise',
        detail: 'Maintain $1,800 in spending.',
        outcome:
          'Savings rise from $200 to $300. The savings rate moves from 10% to about 14% even though investment returns did not change.',
      },
      {
        label: 'Spend the raise',
        detail: 'Raise spending to $1,900.',
        outcome:
          'Savings remain $200. Your savings rate falls slightly because income increased while the amount saved stayed flat.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'producer-mindset',
    situation:
      'You have $90 and one free evening. You can buy a branded item or make samples for paying customers.',
    options: [
      {
        label: 'Buy the branded item',
        detail: 'Spend the evening shopping.',
        outcome:
          'You have the item and $90 less cash. Nothing is available to sell next week.',
      },
      {
        label: 'Make a batch of samples',
        detail: 'Use the evening and $90 to produce preorders.',
        outcome:
          'Customers pay $150. You finish with a repeatable offer and $60 of net proceeds.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'lifestyle-creep',
    situation:
      'A raise adds $200 a month. A new subscription package and rent upgrade together would cost $180 monthly.',
    options: [
      {
        label: 'Take the recurring upgrades',
        detail: 'Add $180 to fixed spending.',
        outcome:
          'Only $20 of the raise stays available each month, and the new commitments continue if the raise disappears.',
      },
      {
        label: 'Keep fixed expenses flat',
        detail: 'Set the $200 increase aside.',
        outcome:
          'You gain $200 a month of flexibility instead of turning the raise into another bill.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'status-vs-wealth',
    situation:
      'Your business has $350 spare. A sponsored award offers publicity. A reliable tool could improve paid output.',
    options: [
      {
        label: 'Buy the award package',
        detail: 'Pay $350 for the spotlight.',
        outcome:
          'Recognition goes up briefly. Operating profit is unchanged and the cash is gone.',
      },
      {
        label: 'Buy the productive tool',
        detail: 'Spend $350 on faster work.',
        outcome:
          'You skip the spotlight and add $45 in monthly operating profit.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'pay-yourself-first',
    situation:
      'A client pays $800. After bills and impulse spending, past months left nearly nothing. Decide when to move $80 into savings.',
    options: [
      {
        label: 'Transfer $80 on payday',
        detail: 'Set it aside before opening the spending budget.',
        outcome:
          'The other $720 is available for spending. Savings rose before any discretionary decisions could crowd them out.',
      },
      {
        label: 'Save whatever is left',
        detail: 'Spend from the full $800 first.',
        outcome:
          'Only $15 remains at month-end, so the intended $80 transfer doesn\'t happen.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'profit-first',
    situation:
      'The shop receives $1,000. Its usual habit is to spend the deposit on operations and call anything left profit.',
    options: [
      {
        label: 'Pay operations first',
        detail: 'Cover every possible operating request.',
        outcome:
          'Operations take $930. Only $70 remains, and nothing was earmarked for taxes or owner pay.',
      },
      {
        label: 'Split revenue on arrival',
        detail: 'Reserve $50 profit, $150 tax, $200 owner pay, $600 operations.',
        outcome:
          'Profit, taxes and owner pay are funded first. You work within the $600 operating budget.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'five-laws-of-gold',
    situation:
      'A friend promises rapid gains from an unfamiliar deal. You have $100 already saved and can seek advice about a product you understand.',
    options: [
      {
        label: 'Invest where you understand the risk',
        detail: 'Keep the savings and choose an explained, modest return.',
        outcome:
          'You protect the principal and receive a small, understandable payout.',
      },
      {
        label: 'Chase the promised windfall',
        detail: 'Hand over the $100 without reviewing it.',
        outcome:
          'The scheme fails. Both the promised gains and the original savings disappear.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'seven-cures',
    situation:
      'A household earns $1,000 and owes $750 for essentials. The rest usually disappears. You can write a budget or rely on memory.',
    options: [
      {
        label: 'Use one undivided pot',
        detail: 'Keep discretionary spending and savings together.',
        outcome:
          'The $250 is spent without a record, leaving nothing to put away.',
      },
      {
        label: 'Keep a tenth and budget the rest',
        detail: 'Set aside $100, pay essentials and cap wants at $150.',
        outcome:
          'You save a tenth of income, cover necessities, and put a real limit on optional spending.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'budget-allocation',
    situation:
      'You have $1,000 to allocate. Essentials cost $500, optional spending is flexible, and $200 is your savings goal.',
    options: [
      {
        label: 'Reserve each category',
        detail: 'Allocate $500 needs, $300 wants and $200 savings.',
        outcome:
          'The numbers fit together. A want can grow only if another part of the budget changes.',
      },
      {
        label: 'Give wants the first claim',
        detail: 'Spend $430 on wants before saving.',
        outcome:
          'After needs, only $70 of the $200 savings goal remains.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'emergency-buffer',
    situation:
      'Monthly essentials are $200. You have $600 in cash and a tempting $500 investment. A supplier is late and you\'ll need another month\'s expenses.',
    options: [
      {
        label: 'Invest the reserve',
        detail: 'Put $500 of cash into the deal.',
        outcome:
          'Only $100 stays liquid. The $200 shortfall forces a sale under pressure.',
      },
      {
        label: 'Protect three months of expenses',
        detail: 'Keep all $600 in the reserve.',
        outcome:
          'The late payment takes $200 from cash. You can pay bills without selling any investment.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'affordability-test',
    situation:
      'A $180 tool might be useful, but you hold only $400 and must pay a $300 bill next week. Decide how to respond to the offer.',
    options: [
      {
        label: 'Wait until the bill is funded',
        detail: 'Test affordability against available cash after commitments.',
        outcome:
          'You retain the full $300 needed for the bill, with $100 available afterward.',
      },
      {
        label: 'Buy because sticker price is below your balance',
        detail: 'Pay $180 from the $400 balance.',
        outcome:
          'You have $220 left and are $80 short on a known bill.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'cost-compounding',
    situation:
      'Two funds hold the same assets. Before fees each earns a flat 5% in this ten-year scenario. One charges 0.2% annually and the other 2%.',
    options: [
      {
        label: 'Buy the higher-fee fund',
        detail: 'Keep the same holdings but pay 2% a year.',
        outcome:
          'With a 3% modeled net annual return, $1,000 grows to about $1,344 after ten years.',
      },
      {
        label: 'Buy the lower-fee fund',
        detail: 'Keep the same holdings and pay 0.2% a year.',
        outcome:
          'With a 4.8% modeled net annual return, $1,000 grows to about $1,598 after ten years. The returns that would have been fees also stayed invested.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'mr-market',
    situation:
      'The same fund is quoted at $18 today after $24 yesterday. Your estimate of the holdings is still $22 and no business news has changed it.',
    options: [
      {
        label: 'Use your valuation',
        detail: 'Buy a small position at $18 within your budget.',
        outcome:
          'You paid below your estimate. The next daily quote matters less than whether your estimate holds up.',
      },
      {
        label: 'Treat the quote as the value',
        detail: 'Wait to buy until the higher $24 quote returns.',
        outcome:
          'You end up paying more despite identical holdings. You used market mood as your valuation.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'margin-of-safety',
    situation:
      'A used press looks worth $500. Your estimate could be $100 too high. There are two sellers, and the machine condition is comparable.',
    options: [
      {
        label: 'Pay $485',
        detail: 'Accept the nearly full valuation to close quickly.',
        outcome:
          'If the low $400 estimate is right, you overpaid by $85.',
      },
      {
        label: 'Offer $360',
        detail: 'Leave room for repair and a wrong estimate.',
        outcome:
          'Even at the low $400 estimate you still have a $40 margin.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'circle-of-competence',
    situation:
      'You understand print-shop order margins. A friend offers a higher projected return from a complex contract you cannot explain.',
    options: [
      {
        label: 'Fund the offer you can evaluate',
        detail: 'Use the margins and the customer list you can verify.',
        outcome:
          'The return is more modest, but you can trace what creates it and what might cause a loss.',
      },
      {
        label: 'Buy the opaque contract',
        detail: 'Rely on the higher projected return alone.',
        outcome:
          'A fee you hadn\'t understood wipes out most of the supposed margin.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'passive-income-ladder',
    situation:
      'You earn $25 a month from a small income asset. After four months, the $100 of payouts can buy another asset or fund a weekend away.',
    options: [
      {
        label: 'Spend the payouts',
        detail: 'Use all four months of income for the trip.',
        outcome:
          'The payouts still total $25 monthly, with no additional income rung.',
      },
      {
        label: 'Buy the second income asset',
        detail: 'Reinvest the $100 for another $8 monthly.',
        outcome:
          'Your monthly asset income moves from $25 to $33. You now have two income sources.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'diversification',
    situation:
      'You hold $600 in one business. You have $300 more to invest and the sector then faces a downturn.',
    options: [
      {
        label: 'Buy a different asset class',
        detail: 'Put the $300 into a broad bond allocation.',
        outcome:
          'The sector setback affects the business stake. The bond holding spreads exposure across two different asset classes.',
      },
      {
        label: 'Buy more of the same business',
        detail: 'Put all $300 into a matching stake.',
        outcome:
          'You start with $900 in the same exposure. The same downturn hits the entire portfolio.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'good-vs-bad-debt',
    situation:
      'You can borrow $300 at a $20 monthly payment. One purchase produces cash; the other is for personal use.',
    options: [
      {
        label: 'Finance a personal upgrade',
        detail: 'Take the loan for a new entertainment setup.',
        outcome:
          'No income arrives from the purchase. Your cash flow falls by $20 each month.',
      },
      {
        label: 'Finance productive equipment',
        detail: 'Buy equipment that nets $35 before the payment.',
        outcome:
          'After the $20 payment, monthly cash flow improves by $15.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'productive-vs-parasitic-debt',
    situation:
      'Two $500 loans cost $35 per month. One pays for a press attachment and one pays for a display renovation with no expected sales.',
    options: [
      {
        label: 'Fund the attachment',
        detail: 'Use the loan to add $55 of monthly margin.',
        outcome:
          'Net operating cash rises by $20 monthly after the loan payment.',
      },
      {
        label: 'Fund the display',
        detail: 'Take the loan without a plan for added sales.',
        outcome:
          'The $35 payment takes cash every month and the display produces no offsetting income.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'leverage-guardrails',
    situation:
      'A loan for extra equipment needs a $100 payment each month. Cash in reserve is $120. A late client payment could delay income for two months.',
    options: [
      {
        label: 'Sign the loan today',
        detail: 'Take the capacity without an extra reserve.',
        outcome:
          'The second $100 payment is due before the client pays. The buffer is too small and you have to borrow again.',
      },
      {
        label: 'Wait for a bigger buffer',
        detail: 'Build a $300 reserve and recheck the deal.',
        outcome:
          'Two missed receipts still leave cash for the loan payments. The same deal is less fragile.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'roi-beats-borrowing-cost',
    situation:
      'Two equipment projects each require financing that costs $30 a month. One makes $50 of net operating return before financing and one makes $25.',
    options: [
      {
        label: 'Fund the $50 return',
        detail: 'Compare the return to the full $30 borrowing cost.',
        outcome:
          'You keep $20 per month after financing.',
      },
      {
        label: 'Fund the $25 return',
        detail: 'Choose the cheaper-looking project without comparing monthly amounts.',
        outcome:
          'The return falls $5 short of financing each month.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'avalanche-vs-snowball',
    situation:
      'One loan owes $200 at 3% monthly and another owes $80 at 1%. Minimum payments are covered. You have $80 extra.',
    options: [
      {
        label: 'Clear the smaller balance',
        detail: 'Use the snowball method to close one account.',
        outcome:
          'You remove an entire bill quickly. This reduces next month\'s interest by $0.80.',
      },
      {
        label: 'Pay the higher-rate balance',
        detail: 'Apply the $80 to the 3% loan first.',
        outcome:
          'Next month\'s interest falls by $2.40, three times the reduction from the smaller payoff.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'debt-spiral',
    situation:
      'You are $50 short on recurring bills. Borrowing covers the shortfall today but adds an extra $10 cost to the next round.',
    options: [
      {
        label: 'Borrow again without changing bills',
        detail: 'Fill each month\'s shortfall with another loan.',
        outcome:
          'The shortfall grows from $50 to $60 to $70. The loans hide the original gap while making it larger.',
      },
      {
        label: 'Cut the recurring gap',
        detail: 'Remove $50 of costs before taking another loan.',
        outcome:
          'The next month balances without a new payment, stopping the cycle.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'specific-knowledge',
    situation:
      'You know how to diagnose vintage gear that most shops won\'t touch. A generic repair job pays $45. A specialist job pays $130 with the same material cost.',
    options: [
      {
        label: 'Offer generic repairs',
        detail: 'Compete for the common $45 job.',
        outcome:
          'You get work, but more shops can offer the same service at a similar price.',
      },
      {
        label: 'Sell your specialist skill',
        detail: 'Take on the $130 diagnostic job.',
        outcome:
          'Using hard-to-copy knowledge earns $85 more on the same material spend.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'leverage-naval',
    situation:
      'A repair tutorial can earn $40 each time you teach it live. You can instead record a reusable version for six paying learners without teaching six times.',
    options: [
      {
        label: 'Make a reusable product',
        detail: 'Spend one block creating it and sell access six times at $20.',
        outcome:
          'The session sells for $120 total from the same creation block. Media multiplies output without repeating each hour.',
      },
      {
        label: 'Teach one more live session',
        detail: 'Sell one hour for $40.',
        outcome:
          'You earn $40. Serving another learner requires another hour.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'permissionless-leverage',
    situation:
      'You have a useful maintenance calculator. A distributor will review it in three months, or you can publish it on your own site today.',
    options: [
      {
        label: 'Wait for a distributor',
        detail: 'Ask for approval before customers can use it.',
        outcome:
          'No customers can use it during the review window.',
      },
      {
        label: 'Publish it yourself',
        detail: 'Put it online and collect the first eight signups.',
        outcome:
          'Eight people try the same tool without requiring a gatekeeper or eight separate manual deliveries.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'productize-yourself',
    situation:
      'You repeatedly build custom pricing worksheets. A bespoke job pays $70, or a standard template could sell to five shops at $25 each.',
    options: [
      {
        label: 'Package your repeated work',
        detail: 'Sell a self-serve template and setup guide.',
        outcome:
          'Five shops buy the same product for $125 without paying for five new custom builds.',
      },
      {
        label: 'Take one more bespoke job',
        detail: 'Rebuild the worksheet for one client.',
        outcome:
          'You earn $70 this time. The next customer needs another custom job.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'judgment-multiplies-leverage',
    situation:
      'A $250 distribution campaign can send ten times more visitors to your offer. The checkout has failed on two of three test orders.',
    options: [
      {
        label: 'Scale immediately',
        detail: 'Spend the whole budget on extra traffic.',
        outcome:
          'The broken checkout sees ten times more visitors but still loses most orders. Leverage amplified the wrong thing.',
      },
      {
        label: 'Fix the checkout first',
        detail: 'Use a small test, then put the budget behind a working offer.',
        outcome:
          'More visitors now reach a checkout that can take their orders. Leverage multiplies the validated decision.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'human-vs-capital',
    situation:
      'Your next shift earns $60 but uses one work slot. A $300 income asset can pay $3 per month without a slot.',
    options: [
      {
        label: 'Take the paid shift',
        detail: 'Trade one work slot for $60.',
        outcome:
          'You have $60 today. The income stops when the shift stops.',
      },
      {
        label: 'Buy the $300 income asset',
        detail: 'Give up cash now to own a $3 monthly payout.',
        outcome:
          'You receive $3 in the next month without working a shift. That\'s capital income rather than labor income.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'law-of-effection',
    situation:
      'A one-to-one training session helps one retailer earn $80. A reusable checklist could help ten retailers and earn $20 from each.',
    options: [
      {
        label: 'Deliver to more businesses',
        detail: 'Test a repeatable checklist with ten retailers.',
        outcome:
          'Ten shops get the benefit. At $20 each that earns $200 overall.',
      },
      {
        label: 'Sell only one session',
        detail: 'Spend the same effort on one $80 client.',
        outcome:
          'You earn $80 and help one retailer. The service hasn\'t widened its reach.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'fastlane-equation',
    situation:
      'A service does four jobs a week at $20 margin. A repeatable process could let the team deliver ten jobs at $20 without adding owner hours.',
    options: [
      {
        label: 'Raise your hours again',
        detail: 'Keep the same system and add two jobs personally.',
        outcome:
          'Profit moves from $80 to $120, and the owner\'s time cost rises.',
      },
      {
        label: 'Increase scale without more owner hours',
        detail: 'Use the documented process to fill ten slots.',
        outcome:
          'Ten jobs at $20 margin produce $200 a week from the same owner hours.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'three-roadmaps',
    situation:
      'You have $300 to use. You can spend it, invest as a saver, or run a small test of a business system you can own.',
    options: [
      {
        label: 'Test the owned system',
        detail: 'Use $60 on preorders and keep the other $240 liquid.',
        outcome:
          'If customers order, the test funds the next batch. Failure costs only $60. This is the business-building route.',
      },
      {
        label: 'Choose the long-term savings route',
        detail: 'Put $300 into a diversified long-term holding.',
        outcome:
          'You build savings gradually. There is no test of a business you can own and scale.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'business-minimum',
    situation:
      'A potential client praises your idea, but nobody has paid. A first batch would cost $100 to deliver.',
    options: [
      {
        label: 'Build before agreeing a price',
        detail: 'Spend $100 on samples and hope buyers appear.',
        outcome:
          'The idea gets compliments. Revenue is still $0 and the batch cost $100.',
      },
      {
        label: 'Collect a paid preorder',
        detail: 'Agree a $160 price, collect payment and deliver for $100.',
        outcome:
          'You now have a paying customer, a delivery process and $60 profit.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'monopoly-over-competition',
    situation:
      'Most local printers compete on cheap posters. Museum exhibitions need archival printing with proofing, and they have no nearby specialist.',
    options: [
      {
        label: 'Serve the unmet museum niche',
        detail: 'Offer archival proofing with a specialist process.',
        outcome:
          'You win a repeat account at a higher margin because the museum cannot easily substitute a generic printer.',
      },
      {
        label: 'Copy the discount printers',
        detail: 'Compete on the same $20 poster package.',
        outcome:
          'You match competitors\' prices and win a small margin on an interchangeable job.',
      },
    ],
    lesson: 0,
  },
  {
    principleId: 'zero-to-one',
    situation:
      'Customers lose hours cleaning up poster files. Competitors sell more poster formats, but no one offers a fix for bad files.',
    options: [
      {
        label: 'Add another standard format',
        detail: 'Expand the existing catalogue.',
        outcome:
          'You have one more common option, and customers still fix the same files themselves.',
      },
      {
        label: 'Build a file-checking service',
        detail: 'Prototype automatic checks and have two customers use them.',
        outcome:
          'The service solves a job customers couldn\'t buy locally. Both testers pay for the new workflow.',
      },
    ],
    lesson: 1,
  },
  {
    principleId: 'social-capital',
    situation:
      'You can spend your spare hour selling directly or helping another owner with a shipment problem. A potential customer later asks them for a supplier recommendation.',
    options: [
      {
        label: 'Help the owner first',
        detail: 'Make the useful introduction without charging for it.',
        outcome:
          'The owner later refers a $180 order. The relationship creates access you could not buy with that hour alone.',
      },
      {
        label: 'Spend the hour on a cold pitch',
        detail: 'Make one additional sales call.',
        outcome:
          'You might get immediate attention, but there is no trusted referral when the buyer asks.',
      },
    ],
    lesson: 0,
  },
]

/** The practice case for a principle, if it has one. */
export function practiceCaseFor(principleId: string): PracticeCase | undefined {
  return PRACTICE_CASES.find((c) => c.principleId === principleId)
}
