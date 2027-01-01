// Every seed, by name. To add one: write it in this folder (see seed-types.ts) and list it here.
import type { Seed } from '../seed-types'
import { alikeFormats } from './alike-formats'
import { csvExport } from './csv-export'
import { empty } from './empty'
import { freshInstall } from './fresh-install'
import { gettingStarted } from './getting-started'
import { ignoredFormat } from './ignored-format'
import { knownPayment } from './known-payment'
import { lateScan } from './late-scan'
import { legacyCategories } from './legacy-categories'
import { manyCategories } from './many-categories'
import { merchantBesideDate } from './merchant-beside-date'
import { neverScanned } from './never-scanned'
import { oldDrafts } from './old-drafts'
import { merchants } from './merchants'
import { messageFormats } from './message-formats'
import { moneyInFormats } from './money-in-formats'
import { noBudget } from './no-budget'
import { paceAhead, paceOn, paceUnder } from './pace'
import { manyReceipts, receipts } from './receipts'
import { recentCategory } from './recent-category'
import { review } from './review'
import { scanDue, scanDueSmsOff } from './scan-due'
import { screenshots } from './screenshots'
import { sharedPayments } from './shared-payments'
import { sixMonths } from './six-months'
import { smsOff } from './sms-off'
import { standard } from './standard'
import { statements } from './statements'
import { stoppedFormat } from './stopped-format'
import { sureSpends } from './sure-spends'

export const SEEDS: readonly Seed[] = [
  standard,
  sixMonths,
  noBudget,
  empty,
  paceUnder,
  paceOn,
  paceAhead,
  legacyCategories,
  messageFormats,
  moneyInFormats,
  manyCategories,
  csvExport,
  freshInstall,
  gettingStarted,
  statements,
  smsOff,
  sureSpends,
  recentCategory,
  merchantBesideDate,
  alikeFormats,
  oldDrafts,
  stoppedFormat,
  neverScanned,
  ignoredFormat,
  merchants,
  review,
  knownPayment,
  screenshots,
  sharedPayments,
  receipts,
  manyReceipts,
  scanDue,
  scanDueSmsOff,
  lateScan,
]

export function findSeed(name: string): Seed {
  const seed = SEEDS.find((candidate) => candidate.name === name)
  if (!seed) throw new Error(`No seed "${name}". Seeds: ${SEEDS.map((s) => s.name).join(', ')}.`)
  return seed
}
