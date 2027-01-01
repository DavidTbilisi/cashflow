import type { NECSTAnswers } from '../entities/types'

/** What a player can learn about one criterion: a fact that meets it, and one that only sounds as if it does. */
export interface FactPair { strong: string; weak: string }

/**
 * Facts for every venture that needs the NECST test, by card id. Each draw deals one
 * of each pair (see dealVenture), so the same venture can be sound once and weak the next time.
 */
export const VENTURE_FACTS: Record<string, Record<keyof NECSTAnswers, FactPair>> = {
  ast_04: {
    need: { strong: 'Customers have renewed their contracts eight years running.', weak: 'In a survey, 9 in 10 people liked the idea of the service.' },
    entry: { strong: 'It holds a license that takes two years to get.', weak: 'It needs no license or special equipment, so there was little to set up.' },
    control: { strong: 'It owns its booking site and customer list, and sets its own prices.', weak: 'Nine in ten bookings arrive through one app, with no marketing needed.' },
    scale: { strong: 'New crews follow the same manual, and the last three paid for themselves.', weak: 'The owner visits and prices every job in person, so each quote is exact.' },
    time: { strong: 'A manager ran it alone for four months while the owner was ill.', weak: 'The owner answers every call, day or night, and customers love it.' },
  },
  bd_franchise: {
    need: { strong: 'The lunch line has been out of the door for six years.', weak: 'Opening week was packed, with every sandwich at half price.' },
    entry: { strong: 'The contract bars any other branch within 10 miles.', weak: 'Permits are quick here, so a sandwich shop can open within a week.' },
    control: { strong: 'You choose your suppliers and set your own prices.', weak: 'Head office takes care of the prices, the menu and the suppliers.' },
    scale: { strong: 'One manager can look after several branches with the same playbook.', weak: 'The owner finishes every sandwich by hand, which is what regulars come for.' },
    time: { strong: 'The last owner spent a winter abroad, and sales didn’t change.', weak: 'The owner is proud of not missing a single day in nine years.' },
  },
  dec_03: {
    need: { strong: 'Forty strangers have already paid a deposit.', weak: 'Everyone you’ve told says they would buy one.' },
    entry: { strong: 'The design is patented, and the tooling took a year to build.', weak: 'You could launch in a weekend with tools anyone can buy.' },
    control: { strong: 'Orders come through your own shop, at prices you set.', weak: 'One big marketplace would bring in all the customers for you.' },
    scale: { strong: 'Ten times the orders would mean one more shift at the factory.', weak: 'You make each one to measure, so every customer gets something unique.' },
    time: { strong: 'A fulfillment company handles orders, packing and support.', weak: 'It earns well in any month you work on it full time.' },
  },
  sys_05: {
    need: { strong: 'People using the free version keep asking to pay for more.', weak: 'Your launch post got 3,000 likes.' },
    entry: { strong: 'It runs on data you spent two years collecting, which nobody else has.', weak: 'You built it in a weekend from a popular template.' },
    control: { strong: 'You sell it on your own site and hold the customer list.', weak: 'It’s a featured add-on inside another company’s app.' },
    scale: { strong: 'New customers download it and start without any help.', weak: 'Every customer gets a personal setup call with you.' },
    time: { strong: 'Sales held steady while you were offline for three months.', weak: 'Sales jump each time you release an update, then fade within days.' },
  },
  sys_06: {
    need: { strong: 'Half of new viewers come because a friend told them to.', weak: 'One video went viral last month and reached a million views.' },
    entry: { strong: 'The experts you film only talk to you, after years of building trust.', weak: 'You cover each day’s trending topics, like the biggest channels do.' },
    control: { strong: 'Viewers sign up to your own email list, and sponsors pay you directly.', weak: 'One platform recommends you to all of your viewers, for free.' },
    scale: { strong: 'An episode takes the same work for 100 viewers or 100,000.', weak: 'Members pay well for a monthly one-to-one call with you.' },
    time: { strong: 'Old episodes still bring in most of the income.', weak: 'It does very well as long as you post every day.' },
  },
}
