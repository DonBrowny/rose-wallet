import { merchantKeyFromName } from './merchant-key-from-name'

/** Key for every ATM cash withdrawal: the narration holds only a location. */
export const ATM_CASH_KEY = 'atm cash'

const MAX_FALLBACK_WORDS = 4

// Slash format: "UPI/DR/<ref>/<NAME>/<bank code>/<handle>/..." (SBI). Other banks drop
// the direction or put the name before the ref, so the name is the segment after an
// optional direction and an optional numeric ref. SBI also writes "REF" there for a
// refund row, which carries no payee name.
const UPI_SLASH = /\bupi\/(.*)$/i
const UPI_DIRECTION = /^(?:dr|cr|ref|rev|p2a|p2m)$/i

// "M/S" (messrs) before a business name; its slash would split the name segment.
const MESSRS = /\bm\/s\b\.?\s*/gi

// Dash format: "UPI-<NAME>-<handle>-<IFSC>-<ref>-..." (HDFC).
const UPI_DASH_NAME = /\bupi-([^-]+)-/i

// A handle may contain "-", which is also the dash format's separator, so dash-format
// narrations are split on "-" before the handle is looked for.
export const UPI_HANDLE = /[a-z0-9][a-z0-9._-]*@[a-z][a-z0-9]*/i

// SBI tail: "AT <branch code> <branch name>". The branch is the account's home branch
// and is on every row, so it must never become a key.
const BRANCH_TAIL = /\bat\s+\d{3,}\b.*$/i

// IFSC: 4 letters, a zero, 6 letters or digits ("EXMP0000003").
const IFSC = /\b[a-z]{4}0[a-z0-9]{6}\b/gi

// A date in the text ("TILL 31-MAR-2024"): it changes every period, so it is no key.
const DATE_WITH_MONTH = /\b\d{1,2}[-/ .]?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[-/ .]?\d{2,4}\b/gi

// Any token with two or more digits: numbers, UTRs ("EXMPN12345678901"), card and txn
// codes. In free text these change from row to row.
const CODE_TOKEN = /\b[a-z]*\d[a-z]*\d[a-z0-9]*\b/gi

// HDFC ATM withdrawals start with a code instead of "ATM": NWD (other bank's ATM),
// EAW and ATW (own ATMs).
const HDFC_ATM = /^(?:nwd|eaw|atw)-/i

const BOILERPLATE = new Set([
  'upi',
  'pos',
  'neft',
  'imps',
  'rtgs',
  'ach',
  'nach',
  'ecs',
  'transfer',
  'trf',
  'tfr',
  'payment',
  'ref',
  'txn',
  'dr',
  'cr',
  'to',
  'by',
  'from',
  'in',
  'at',
  'no',
  'wdl',
  'dep',
  'atm',
  'cash',
  'chq',
  'mmt',
  'inb',
  'debit',
  'credit',
  'card',
  'purchase',
])

function isAtmCashWithdrawal(narration: string): boolean {
  if (HDFC_ATM.test(narration)) return true
  return /\batm\b/i.test(narration) && /\b(?:wdl|cash|withdrawal)\b/i.test(narration)
}

function significantWords(text: string): string[] {
  return merchantKeyFromName(text)
    .split(' ')
    .filter((word) => word.length > 1 && !BOILERPLATE.has(word))
}

function keyFromWords(narration: string): string {
  const text = narration.replace(IFSC, ' ').replace(DATE_WITH_MONTH, ' ').replace(CODE_TOKEN, ' ')
  return significantWords(text).slice(0, MAX_FALLBACK_WORDS).join(' ')
}

function upiSlashName(narration: string): string | undefined {
  const match = narration.match(UPI_SLASH)
  if (!match) return undefined
  const segments = match[1].split('/').map((segment) => segment.trim())
  if (UPI_DIRECTION.test(segments[0])) segments.shift()
  if (/^\d+$/.test(segments[0])) segments.shift()
  return segments[0]
}

function upiHandle(narration: string): string | undefined {
  const separators = UPI_DASH_NAME.test(narration) ? /[\s/-]+/ : /[\s/]+/
  for (const token of narration.split(separators)) {
    const handle = token.match(UPI_HANDLE)?.[0]
    if (handle) return handle.toLowerCase()
  }
  return undefined
}

function keyFromUpiName(narration: string): string {
  const name = upiSlashName(narration) ?? narration.match(UPI_DASH_NAME)?.[1]
  // A handle in the name slot is left to the handle step, which keeps its "@bank".
  if (!name || name.includes('@')) return ''
  // A name of only boilerplate ("NO" on an SBI refund row) is no name.
  if (significantWords(name).length === 0) return ''
  return merchantKeyFromName(name)
}

/**
 * Merchant key from a statement narration (as cleaned by the parser), tried in order:
 * the payee name inside a UPI narration, else the UPI handle, else the first 4
 * significant words. Returns null when nothing usable is left.
 *
 * A name is only taken when it still holds letters after normalization, so a payee
 * written as a phone number falls through to the handle.
 */
export function merchantKeyFromNarration(raw: string): string | null {
  const narration = raw.replace(BRANCH_TAIL, ' ').replace(MESSRS, '').trim()

  const upiName = keyFromUpiName(narration)
  if (/[a-z]/.test(upiName)) return upiName

  const handle = upiHandle(narration)
  if (handle) return handle

  if (isAtmCashWithdrawal(narration)) return ATM_CASH_KEY

  return keyFromWords(narration) || null
}
