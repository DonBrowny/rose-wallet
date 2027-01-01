// Every check, by name. To add one: write it in this folder (see check-runner.ts) and list it here.
import type { Check } from '../check-runner'
import { categoryLooks } from './category-looks'
import { csvExport } from './csv-export'
import { exportsRemoved } from './exports-removed'
import { formatDeciders } from './format-deciders'
import { formatDirections } from './format-directions'
import { knownPaymentUndone } from './known-payment'
import { manageCategories } from './manage-categories'
import { merchantsCombined } from './merchants-combined'
import { newCategory } from './new-category'
import { oldDraftsCheck } from './old-drafts'
import { onboardingNewUser } from './onboarding-new-user'
import { receiptsGone, receiptsKept, receiptsUpdate } from './receipts'
import { recategoriseMerchant } from './recategorise-merchant'
import { reminderShown, remindersAfterScan, remindersEveryDay, remindersNone, remindersPlanned } from './reminders'
import { screenshotKept, screenshotsGone, screenshotsUpdate } from './screenshots'
import { sharedAdded, sharedLeftAfterTap } from './shared-payments'
import { statementImport } from './statement-import'
import { pastImportsUndo, statementTemplatesDeleted } from './statement-lists'
import { templateBuilder } from './template-builder'

export const CHECKS: readonly Check[] = [
  categoryLooks,
  recategoriseMerchant,
  csvExport,
  exportsRemoved,
  statementImport,
  onboardingNewUser,
  newCategory,
  templateBuilder,
  manageCategories,
  pastImportsUndo,
  statementTemplatesDeleted,
  merchantsCombined,
  screenshotKept,
  screenshotsGone,
  screenshotsUpdate,
  receiptsKept,
  receiptsGone,
  receiptsUpdate,
  knownPaymentUndone,
  sharedAdded,
  sharedLeftAfterTap,
  remindersNone,
  remindersPlanned,
  remindersAfterScan,
  remindersEveryDay,
  reminderShown,
  formatDirections,
  formatDeciders,
  oldDraftsCheck,
]

export function findCheck(name: string): Check {
  const check = CHECKS.find((candidate) => candidate.name === name)
  if (!check) throw new Error(`No check "${name}". Checks: ${CHECKS.map((c) => c.name).join(', ')}.`)
  return check
}
