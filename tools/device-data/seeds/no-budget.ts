// The standard seed's month with no budget saved: Home shows the budget prompt in place of the gauge (#106).
// home-no-budget.yaml asserts what this makes certain.
import type { Seed } from '../seed-types'
import { standard } from './standard'

export const noBudget: Seed = {
  ...standard,
  name: 'no-budget',
  description: 'The standard seed with no budget saved: Home asks for one.',
  settings: { ...standard.settings, monthlyBudget: null },
}
