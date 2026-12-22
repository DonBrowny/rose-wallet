// A new user just past onboarding (#121): Home shows the getting-started card with nothing done.
import type { Seed } from '../seed-types'
import { empty } from './empty'

export const gettingStarted: Seed = {
  ...empty,
  name: 'getting-started',
  description: 'The empty seed with the getting-started card on Home, nothing done.',
  settings: { ...empty.settings, gettingStartedSeen: false },
}
