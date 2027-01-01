import type { Card, NECSTAnswers } from '../entities/types'
import type { FactPair } from './ventureFacts'

/** Something a player could build from nothing. Its facts are what they know before the first sale. */
export interface VentureIdea {
  id: string
  name: string
  description: string
  facts: Record<keyof NECSTAnswers, FactPair>
}

export const VENTURE_IDEAS: VentureIdea[] = [
  {
    id: 'own_tutoring',
    name: 'Evening Math Club',
    description: 'Small groups for children who are falling behind at school.',
    facts: {
      need: { strong: 'Parents on your street already pay for lessons across town.', weak: 'Every parent you asked called it a lovely idea.' },
      entry: { strong: 'You spent three years writing the lessons, and nobody else has them.', weak: 'It needs only a table and a free worksheet site.' },
      control: { strong: 'Families book and pay you directly.', weak: 'A tutoring app would send you every family and set the price.' },
      scale: { strong: 'One lesson plan works for any number of groups.', weak: 'Each child would get a plan that you write yourself.' },
      time: { strong: 'The lessons are written so that any teacher can lead them.', weak: 'Children would come for you, and no one else.' },
    },
  },
  {
    id: 'own_meals',
    name: 'Night Shift Meals',
    description: 'Hot meals brought to people who work while the kitchens are closed.',
    facts: {
      need: { strong: 'The hospital’s night staff already pay a taxi to fetch food.', weak: 'Your post about it got 400 likes.' },
      entry: { strong: 'You hold the only permit to sell inside the hospital at night.', weak: 'Anyone with a stove and a bike could do the same.' },
      control: { strong: 'Orders come to your own page, and you set the menu.', weak: 'A delivery app would bring the orders and keep the customer list.' },
      scale: { strong: 'A bigger pot feeds ten times as many for the same work.', weak: 'You would cook each plate to order.' },
      time: { strong: 'The recipes fit on cards that any cook can follow.', weak: 'The taste depends on you being at the stove.' },
    },
  },
  {
    id: 'own_booking',
    name: 'Barber Booking Page',
    description: 'A simple page where a barber’s customers pick their own time.',
    facts: {
      need: { strong: 'Six barbers pay someone to answer the phone all day.', weak: 'Barbers say they might try it if it were free.' },
      entry: { strong: 'It plugs into an old cash register that took you a year to work out.', weak: 'You could build it in a weekend from a template.' },
      control: { strong: 'It runs on your own site, and barbers pay you by card.', weak: 'It would live inside a social network’s page builder.' },
      scale: { strong: 'A new barber signs up without talking to you.', weak: 'You would set up each shop by hand.' },
      time: { strong: 'It fixes most of its own problems and reports the rest.', weak: 'You would have to be on call whenever a shop is open.' },
    },
  },
]

/** An idea as a card, so the NECST test treats it like any other venture. */
export const ideaCard = (idea: VentureIdea): Card =>
  ({ id: idea.id, type: 'event', title: idea.name, description: idea.description, requiresNECST: true, effects: [] })
