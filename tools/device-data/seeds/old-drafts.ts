// Message formats as a scan stored them before #277, for .maestro/sms/old-drafts.json: each took the first shop's
// name, DEMO CAFE, for fixed text. One still needs review, one is in use and one is ignored. The next scan for
// formats gives the first a place for the merchant; the other two stay as they are (the check `old-drafts`).
// Made-up data only.
import type { Seed } from '../seed-types'

const MADE_UP = 'Made-up message for a test.'

export const OLD_DRAFT_TEMPLATES = {
  draft: `Rose Place Bank: Rs.<AMT> debited from A/c XX0000 on 21-12-26 towards DEMO CAFE. ${MADE_UP}`,
  inUse: `Rose Kept Bank alert: INR <AMT> debited on card ending 0000, 21-12-26, towards DEMO CAFE. ${MADE_UP}`,
  ignored: `Rose Quiet Bank note: your account 0000 is debited by Rs <AMT> dated 21-12-26 towards DEMO CAFE. ${MADE_UP}`,
}

export const oldDrafts: Seed = {
  name: 'old-drafts',
  description: 'Three formats drafted before #277 with a shop’s name as text: one to review, one in use, one ignored.',
  settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 },
  data: {
    categories: [
      { id: 1, name: 'Food & dining', favorite: true, look: { icon: 'utensils', slot: 0 } },
      { id: 2, name: 'Other', look: { icon: null, slot: 1 } },
    ],
    merchants: [],
    transactions: [],
    formats: [
      { id: 1, status: 'needs-review', template: OLD_DRAFT_TEMPLATES.draft },
      { id: 2, status: 'approved', template: OLD_DRAFT_TEMPLATES.inUse },
      { id: 3, status: 'rejected', template: OLD_DRAFT_TEMPLATES.ignored },
    ],
  },
}
