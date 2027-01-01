// A new install: no data, onboarding not done, no budget, no scan. The app opens on onboarding (#114).
import type { Seed } from '../seed-types'

export const freshInstall: Seed = {
  name: 'fresh-install',
  description: 'A new install: no categories, no expenses, no budget; the app opens on onboarding.',
  settings: { onboardingCompleted: false, gettingStartedSeen: false, monthlyBudget: null, lastScanDaysAgo: null },
  data: { categories: [], merchants: [], transactions: [] },
}
