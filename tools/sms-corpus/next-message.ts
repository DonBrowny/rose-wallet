/**
 * The next message of the same wording: what a template made from one message meets the next day. Other dates and times
 * in the same shape, other references, balances and numbers, another amount in the other shape and another merchant.
 * The user's own account and the bank's own lines stay. Every value is fixed, so a run always gives the same counts.
 * Taken over from the probe of #238.
 */

/** Text that stays from one message to the next: links, the bank's lines to call or write to. */
const KEEP = [
  /https?:\/\/\S+/gi,
  /\b[\w.]+\/OneCrd\/\S+/gi,
  /\b(?:call(?:\s+us)?(?:\s+(?:on|at))?|dial|missed call on)[\s:-]*\+?\d[\d\-/ ]{3,}\d/gi,
  /\bto\s+(?:block[^.]*?call\s+)?\+?\d{6,}/gi,
  /\bon\s+\+\d{6,}/gi,
  /\bP2[MA]\b|\bKotak811\b/g,
]
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MONTH_NAME =
  '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'

function two(value: number, like: string): string {
  return String(value).padStart(like.length, '0')
}
function otherDay(day: string): string {
  return two(((Number(day) + 10) % 28) + 1, day)
}
function otherMonth(month: string): string {
  return two(((Number(month) + 4) % 12) + 1, month)
}
function otherMonthName(name: string): string {
  const next = MONTHS[(MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 5) % 12]
  if (name === name.toUpperCase()) return next.toUpperCase()
  return next[0].toUpperCase() + next.slice(1)
}

/** Dates and times of a later message, in the same shape and valid. The year stays. */
const DATES: [RegExp, (...parts: string[]) => string][] = [
  [/(?<!\d)(20\d\d)([-:/])(\d\d)\2(\d\d)(?!\d)/g, (_, y, s, m, d) => `${y}${s}${otherMonth(m)}${s}${otherDay(d)}`],
  [
    /(?<![\d,.])(\d{1,2})([-/])(\d{1,2})\2(\d{4}|\d\d)(?!\d)/g,
    (_, d, s, m, y) => `${otherDay(d)}${s}${otherMonth(m)}${s}${y}`,
  ],
  [
    new RegExp(`(?<!\\d)(\\d{1,2})([-/ ]?)${MONTH_NAME}([-/ ']?)(\\d{4}|\\d\\d)(?!\\d)`, 'gi'),
    (_, d, s, m, t, y) => `${otherDay(d)}${s}${otherMonthName(m)}${t}${y}`,
  ],
  [/(?<!\d)(\d\d)-(\d\d)(?![\d-])/g, (_, d, m) => `${otherDay(d)}-${otherMonth(m)}`],
  [
    /(?<![\d,.])(\d{1,2}):(\d\d)(?::(\d\d))?(?!\d)/g,
    (_, h, m, s) =>
      `${two((Number(h) % 11) + 1, h)}:${two((Number(m) + 17) % 60, m)}${s ? `:${two((Number(s) + 23) % 60, s)}` : ''}`,
  ],
]

/** The text with other dates, times, references, balances and numbers. `own` stays, as the user's account does. */
function otherDigits(text: string, own?: string): string {
  const kept: string[] = []
  const keep = (value: string) => `\u0001${String.fromCharCode(0xe000 + kept.push(value) - 1)}\u0001`
  let said = text
  for (const rx of KEEP) said = said.replace(rx, keep)
  if (own) said = said.split(own).join(keep(own))
  for (const [rx, change] of DATES) said = said.replace(rx, (...parts) => keep(change(...(parts as string[]))))
  let back = [...said]
    .map((char, at) => (/\d/.test(char) ? String((Number(char) + 1 + ((at * 7) % 8)) % 10) : char))
    .join('')
  for (let round = 0; round < 4; round += 1) {
    back = back.replace(/\u0001([\ue000-\uf8ff])\u0001/g, (_, at: string) => kept[at.charCodeAt(0) - 0xe000])
  }
  return back
}

const HANDLE = /^[\w.-]+@[a-z]+$/i

function otherMerchant(merchant: string): string {
  if (HANDLE.test(merchant)) return 'blue.lotus-traders77@okaxis'
  if (/^[x*\d]+$/i.test(merchant)) return otherDigits(merchant)
  return merchant.trim().split(/\s+/).length > 1 ? 'ZENITHMART' : 'BLUE LOTUS TRADERS'
}

function otherAmount(original: string): { text: string; value: number } {
  return original.includes(',') ? { text: '250.00', value: 250 } : { text: '1,23,456.78', value: 123456.78 }
}

export interface NextMessage {
  body: string
  amount: number
  merchant: string | undefined
}

/**
 * The next message of a template's wording. `amountText` is the amount as the first message writes it, `merchant` the
 * words tagged as its merchant, `own` the user's account as the message writes it.
 */
export function nextMessage(
  template: string,
  amountText: string,
  merchant: string | undefined,
  own: string | undefined
): NextMessage {
  const amount = otherAmount(amountText)
  const name = merchant && otherMerchant(merchant)
  const body = template
    .split(/(<AMT>|<MERCHANT>)/)
    .map((part) => {
      if (part === '<AMT>') return amount.text
      if (part === '<MERCHANT>') return name ?? part
      return otherDigits(part, own)
    })
    .join('')
  return { body, amount: amount.value, merchant: name }
}

/** The amount as it stands in the message, where the template has its placeholder. */
export function amountTextAt(body: string, template: string): string {
  const before = template.slice(0, template.indexOf('<AMT>'))
  // Before the amount the template is the message itself, but for the merchant when it stands first.
  const start = before.includes('<MERCHANT>') ? body.length - (lengthAfter(template, body) ?? 0) : before.length
  return /^[\d,]+(?:\.\d+)?/.exec(body.slice(start))?.[0].replace(/,$/, '') ?? ''
}

function lengthAfter(template: string, body: string): number | undefined {
  const after = template.slice(template.indexOf('<AMT>') + 5)
  const at = body.lastIndexOf(after)
  if (at < 0) return undefined
  const amount = /[\d,]+(?:\.\d+)?$/.exec(body.slice(0, at))?.[0].length ?? 0
  return body.length - at + amount
}
