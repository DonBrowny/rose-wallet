import { diffArrays } from 'diff'
import { extractWithTemplate, isVolatileAt } from './extract-with-template'
import { AMT_PLACEHOLDER, MERCHANT_PLACEHOLDER } from './placeholders'
import { proposeSlots } from './propose-slots'

export interface PlaceSample {
  body: string
  amount: number
}

/** How many messages are compared, as buildTemplateFromLabels() is given in a draft (MAX_LABEL_SAMPLES). */
export const MAX_PLACE_SAMPLES = 10

interface Token {
  text: string
  start: number
  end: number
}

interface Message {
  sample: PlaceSample
  /** The message with <AMT> in the amount's place. */
  template: string
  tokens: Token[]
  /** What each word has to be in another message of the wording: itself, or any amount, or any changing word. */
  keys: string[]
}

/** The words where two messages differ: from `start` up to `end` in each. */
interface Run {
  start: number
  end: number
  otherStart: number
  otherEnd: number
}

const AMOUNT_KEY = '\u0000amount'
const CHANGING_KEY = '\u0000changing'

/** Words that say what happened to the money, or what kind of payment it was: a wording of its own, never a merchant. */
const MONEY_WORDS =
  /^(?:debit(?:ed)?|credit(?:ed)?|dr|cr|revers(?:ed|al)|refund(?:ed)?|fail(?:ed|ure)?|declined|spent|paid|received|sent|withdrawn|withdrawal|deposit(?:ed)?|transfer(?:red)?|charged|purchased?|cancel+ed|rejected|blocked|pending|success(?:ful)?|txn|transaction|payment|interest)$/i
/** How the money went: a channel or a kind of purchase, never a shop (#318 review). */
const CHANNEL_WORDS =
  /^(?:upi|imps|neft|rtgs|nach|ecs|ach|pos|ecom|atm|online|offline|netbanking|autopay|mandate|emi|si)$/i
/** Where the payment stands. */
const STATUS_WORDS =
  /^(?:initiated|completed|processed|approved|authori[sz]ed|hold|requested|scheduled|due|overdue|successfully)$/i
/** A day of the week, in full or in three letters. */
const WEEKDAYS =
  /^(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)$/i
/** Words after which a changing code stands: a reference, never a name. */
const REFERENCE_WORDS = /^(?:ref|reference|rrn|utr|id|no|refno|txnid)$/i
/** The user's own account or card. */
const ACCOUNT_WORDS = /^(?:a\/c|ac|acc|acct|account|card|creditcard|debitcard|wallet)$/i
/** A bank's own name. */
const BANK_WORDS = /^(?:bank|hdfc|icici|sbi|axis|kotak|federal|idfc|indusind|canara|bob|boi|pnb|uboi|yesbank)$/i

function read(sample: PlaceSample): Message | null {
  const { template, amountPlaced } = proposeSlots(sample.body, sample.amount)
  if (!amountPlaced) return null
  const tokens = [...template.matchAll(/\S+/g)].flatMap(({ 0: text, index }) => piecesOf(text, index))
  return { sample, template, tokens, keys: keysOf(tokens.map(({ text }) => text)) }
}

/**
 * A word, in pieces where a hyphen or a slash joins a number to it: a name can be glued to a number that changes
 * ("9XXXXXX000-EXAMPLE RIDES", "NEFT/IN0000/NAME"), and the template keeps the number as glue before <MERCHANT>.
 */
function piecesOf(text: string, at: number): Token[] {
  const pieces: string[] = []
  for (const piece of text.split(/(?<=[-/])/)) {
    const last = pieces[pieces.length - 1]
    if (last !== undefined && !/\d/.test(last) && !/\d/.test(piece)) pieces[pieces.length - 1] = last + piece
    else pieces.push(piece)
  }
  let start = at
  return pieces.map((piece) => {
    const token = { text: piece, start, end: start + piece.length }
    start = token.end
    return token
  })
}

function keysOf(texts: readonly string[]): string[] {
  // A month stays a month with the hyphen of its date: "11-Jun-26" is in pieces here.
  const bare = texts.map((text) => text.replace(/[-/]+$/, ''))
  return texts.map((text, index) => {
    if (text.includes(AMT_PLACEHOLDER)) return AMOUNT_KEY
    return isVolatileAt(bare, index) ? CHANGING_KEY : text.toLowerCase()
  })
}

/** The runs of words in which `other` differs from `message`, amounts and changing words left out. */
function runsBetween(message: Message, other: Message): Run[] {
  const runs: Run[] = []
  let at = 0
  let otherAt = 0
  let open: Run | undefined
  for (const hunk of diffArrays(message.keys, other.keys)) {
    const length = hunk.value.length
    if (!hunk.added && !hunk.removed) {
      if (open) runs.push(open)
      open = undefined
      at += length
      otherAt += length
      continue
    }
    open ??= { start: at, end: at, otherStart: otherAt, otherEnd: otherAt }
    if (hunk.removed) {
      at += length
      open.end = at
    } else {
      otherAt += length
      open.otherEnd = otherAt
    }
  }
  if (open) runs.push(open)
  return runs
}

/** The words of a run that no merchant has: what happened to the money, an account, a bank's own name, an amount. */
function holdsNoName(keys: readonly string[], tokens: readonly Token[]): boolean {
  return tokens.some(({ text }, index) => {
    if (keys[index] === AMOUNT_KEY) return true
    const bare = text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    if (ACCOUNT_WORDS.test(bare)) return true
    return bare
      .split(/[^\p{L}\p{N}]+/u)
      .some((word) =>
        [MONEY_WORDS, BANK_WORDS, CHANNEL_WORDS, STATUS_WORDS, WEEKDAYS].some((words) => words.test(word))
      )
  })
}

/** Up to ten messages, each of another text once the amount and the changing words are left out. */
function differentTexts(samples: readonly PlaceSample[]): Message[] {
  const seen = new Set<string>()
  const messages: Message[] = []
  for (const sample of samples) {
    if (messages.length === MAX_PLACE_SAMPLES) break
    const message = read(sample)
    if (!message) continue
    const key = message.keys.join(' ')
    if (seen.has(key)) continue
    seen.add(key)
    messages.push(message)
  }
  return messages
}

interface Place {
  /** The message the place is taken from. */
  message: Message
  start: number
  end: number
  /** The messages, this one included, that differ from it in at most this place. */
  members: Message[]
}

/** A run of words that may be a name: it starts and ends with a word that doesn't change by itself, and holds no word that no name has. */
function mayBeName(message: Message, start: number, end: number): boolean {
  const keys = message.keys.slice(start, end)
  if (keys.length === 0 || keys[0] === CHANGING_KEY || keys[keys.length - 1] === CHANGING_KEY) return false
  // A code that changes right after "Ref" or "UTR" is a reference, also when it has no digit.
  const before = message.tokens[start - 1]?.text.replace(/[^\p{L}\p{N}]+/gu, '') ?? ''
  if (REFERENCE_WORDS.test(before)) return false
  return !holdsNoName(keys, message.tokens.slice(start, end))
}

/**
 * The one place where the messages alike to `message` differ from it, or null. Those that differ in more than one run,
 * or only by words added or left out, are of another wording and left out. The runs of the others have to meet in one
 * run of words, and each side of each run has to be a name (mayBeName()).
 */
function placeIn(message: Message, others: readonly Message[]): Place | null {
  let start = Number.POSITIVE_INFINITY
  let end = -1
  const members = [message]
  for (const other of others) {
    const runs = runsBetween(message, other)
    const [run] = runs
    if (runs.length > 1 || (run && (run.end === run.start || run.otherEnd === run.otherStart))) continue
    members.push(other)
    if (!run) continue
    if (!mayBeName(other, run.otherStart, run.otherEnd) || !mayBeName(message, run.start, run.end)) return null
    if (end >= 0 && (run.start > end || run.end < start)) return null
    start = Math.min(start, run.start)
    end = Math.max(end, run.end)
  }
  if (end < 0 || !mayBeName(message, start, end)) return null
  return { message, start, end, members }
}

/** The message's template with <MERCHANT> over the run; punctuation around the run stays, as glue that may be missing. */
function templateWith({ message, start, end }: Place): string {
  const from = message.tokens[start].start
  const to = message.tokens[end - 1].end
  const run = message.template.slice(from, to)
  const lead = /^[^\p{L}\p{N}]*/u.exec(run)?.[0] ?? ''
  const trail = /[^\p{L}\p{N}]*$/u.exec(run.slice(lead.length))?.[0] ?? ''
  return `${message.template.slice(0, from + lead.length)}${MERCHANT_PLACEHOLDER}${message.template.slice(to - trail.length)}`
}

/**
 * A template with a place for the merchant where the messages of a group differ (#277): the amount and the words that
 * change by themselves (isVolatileAt()) left out, exactly one run of words differs, at the same place. Of a group with
 * messages of a second wording, those that share the rest of their words decide, at least two of them; the most of
 * them, the earliest message's among equals. Null when there is no such place: one message or the same name in all,
 * more than one run, or a run that holds what happened to the money, an account or a bank's own name.
 *
 * Names that share a word ("DEMO FOODS", "KAVERI FOODS") give only the words that differ; the user tags the rest on
 * the teaching screen. Whether the template reads the group better than the draft is for the caller to judge.
 */
export function findMerchantPlace(samples: readonly PlaceSample[]): string | null {
  const messages = differentTexts(samples)
  const places = messages.flatMap(
    (message) =>
      placeIn(
        message,
        messages.filter((other) => other !== message)
      ) ?? []
  )
  // The most members first; among equals, the earliest message's.
  const ordered = places
    .map((place, at) => ({ place, at }))
    .sort((a, b) => b.place.members.length - a.place.members.length || a.at - b.at)
  for (const { place } of ordered) {
    const template = templateWith(place)
    if (place.members.every(({ sample }) => readsWithName(template, sample))) return template
  }
  return null
}

/** The template reads the message's amount, and a merchant. */
function readsWithName(template: string, { body, amount }: PlaceSample): boolean {
  const read = extractWithTemplate(template, body)
  return read?.amount === amount && !!read.merchantRaw
}
