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
  sd_food_truck: {
    need: { strong: 'Three office parks have booked it every week for two years.', weak: 'It sold out at the summer festival last year.' },
    entry: { strong: 'It holds one of only 12 street permits the city will ever issue.', weak: 'Any truck can park on this street, so there’s no permit to wait for.' },
    control: { strong: 'It takes orders on its own site and picks its own spots.', weak: 'A delivery app sends it every order and handles the prices.' },
    scale: { strong: 'The recipes are written down, and a second truck opened in a month.', weak: 'The cook invents each day’s menu from memory, and fans adore it.' },
    time: { strong: 'The owner lives in another state and gets a report each week.', weak: 'The owner drives it to every event and knows each customer by name.' },
  },
  sd_online_course: {
    need: { strong: 'Accounting offices pay for it every time they hire.', weak: 'Hundreds of people have joined the free waiting list.' },
    entry: { strong: 'It’s the only course the state accepts for its license.', weak: 'It collects the best free advice from around the web.' },
    control: { strong: 'It sells from its own site, and you’ll hold the student list.', weak: 'A course marketplace promotes it and often puts it on sale.' },
    scale: { strong: 'Lessons and grading are automatic, for ten students or ten thousand.', weak: 'The teacher marks all homework by hand, with a page of comments each.' },
    time: { strong: 'The teacher left a year ago, and sign-ups haven’t slowed.', weak: 'Sign-ups are great in every week that the teacher runs a live class.' },
  },
  sd_cleaning: {
    need: { strong: 'Nine offices have signed again for a third year.', weak: 'Two hundred offices took a flyer and said they’d think about it.' },
    entry: { strong: 'Its crew is cleared to work in the courthouse, which takes a year.', weak: 'All you need to get started is a mop and a van.' },
    control: { strong: 'It signs its own contracts, and no client is over a tenth of sales.', weak: 'One large client provides nearly all the work, so there’s no selling to do.' },
    scale: { strong: 'A checklist trains a new crew in two days.', weak: 'The owner checks every room in person, each night.' },
    time: { strong: 'A supervisor runs the nights, and the owner has a day job.', weak: 'The owner fills in whenever someone is sick, so no shift is missed.' },
  },
  bd_gym: {
    need: { strong: 'Seven in ten members have stayed for more than three years.', weak: 'Sign-ups tripled in January.' },
    entry: { strong: 'It has the only pool in town, on a 20-year lease.', weak: 'It rents standard machines in a unit like many others nearby.' },
    control: { strong: 'Members pay the gym directly, at prices it sets.', weak: 'A fitness pass company sends most of the visitors and sets the rate.' },
    scale: { strong: 'Members let themselves in, and classes play on screens.', weak: 'Everyone trains one-to-one with the founder.' },
    time: { strong: 'The staff ran it through the owner’s six-month trip.', weak: 'The founder opens up at five each morning and closes at ten.' },
  },
  bd_software: {
    need: { strong: 'Dentists have paid for it monthly for five years, and few ever cancel.', weak: 'Dentists at a trade show called it the future.' },
    entry: { strong: 'It took three years to connect it to the insurers’ systems.', weak: 'A student built the first version over a holiday.' },
    control: { strong: 'It runs on its own servers and bills its customers directly.', weak: 'It lives inside a bigger company’s program, which brings in every user.' },
    scale: { strong: 'New clinics set themselves up in an afternoon.', weak: 'Engineers rewrite parts of it for each new clinic.' },
    time: { strong: 'The support team solves problems without calling the founder.', weak: 'The founder fixes every bug personally, often before breakfast.' },
  },
}
