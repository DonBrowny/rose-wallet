import { parseAmount } from '@/utils/pattern/parse-amount'

/** What the user tags in an example message. */
export type TagField = 'amount' | 'merchant'

/** A word of a message: the text between spaces, and where it stands. */
export interface MessageWord {
  text: string
  start: number
  end: number
}

/** The words of the merchant, from one word to another, both included. */
export interface WordRange {
  from: number
  to: number
}

/** The words tagged in one example: the amount is one word, the merchant one or more words next to each other. */
export interface ExampleTags {
  amount?: number
  merchant?: WordRange
}

/** The values the tags stand for, as approval takes them. */
export interface TagValues {
  amount?: number
  merchant?: string
}

// Punctuation a merchant's first or last word may carry from the sentence: "TOKAI." in "to BLUE TOKAI. Ref".
const EDGE_PUNCTUATION = /^[\s.,;:!?'"()[\]{}*-]+|[\s.,;:!?'"()[\]{}*-]+$/g
const NUMBER = /\d[\d,]*(?:\.\d+)?/g

export function messageWords(body: string): MessageWord[] {
  return [...body.matchAll(/\S+/g)].map((match) => ({
    text: match[0],
    start: match.index,
    end: match.index + match[0].length,
  }))
}

/** The amount a word stands for: 480 for "Rs.480.00". None for a word with no number, or with more than one ("18-08-26"). */
export function wordAmount(word: string): number | undefined {
  const numbers = word.match(NUMBER) ?? []
  if (numbers.length !== 1) return undefined
  return parseAmount(numbers[0]) ?? undefined
}

/** The merchant the words stand for, as written in the message, without the sentence's punctuation around it. */
export function merchantText(body: string, words: readonly MessageWord[], range: WordRange): string {
  return body.slice(words[range.from].start, words[range.to].end).replace(EDGE_PUNCTUATION, '')
}

export function isInRange(index: number, range: WordRange | undefined): boolean {
  return range !== undefined && index >= range.from && index <= range.to
}

export function tagValues(body: string, words: readonly MessageWord[], tags: ExampleTags): TagValues {
  const amount = tags.amount === undefined ? undefined : wordAmount(words[tags.amount].text)
  const merchant = tags.merchant ? merchantText(body, words, tags.merchant) || undefined : undefined
  return { amount, merchant }
}

/** Whether a word can be tapped for a field: the amount is a word with a number; the amount and the merchant never share a word. */
export function canTag(words: readonly MessageWord[], tags: ExampleTags, field: TagField, index: number): boolean {
  if (field === 'merchant') return index !== tags.amount
  return wordAmount(words[index].text) !== undefined && !isInRange(index, tags.merchant)
}

/**
 * The tags after a tap. The amount moves to the word. A merchant word next to the merchant joins it; its first or
 * last word leaves it; any other word starts the merchant again.
 */
export function tapWord(tags: ExampleTags, field: TagField, index: number): ExampleTags {
  if (field === 'amount') return { ...tags, amount: index }

  const range = tags.merchant
  let merchant: WordRange | undefined = { from: index, to: index }
  if (range && index === range.from - 1) merchant = { from: index, to: range.to }
  else if (range && index === range.to + 1) merchant = { from: range.from, to: index }
  else if (range && range.from === range.to && index === range.from) merchant = undefined
  else if (range && index === range.from) merchant = { from: index + 1, to: range.to }
  else if (range && index === range.to) merchant = { from: range.from, to: index - 1 }
  return { ...tags, merchant }
}

/** The words of what the app already read, so a correct example needs no tap. A value not found is left untagged. */
export function prefillTags(body: string, words: readonly MessageWord[], values: TagValues): ExampleTags {
  const amountAt = words.findIndex(({ text }) => values.amount !== undefined && wordAmount(text) === values.amount)
  const amount = amountAt < 0 ? undefined : amountAt
  const wanted = values.merchant?.trim().toLowerCase()
  if (!wanted || wanted === 'unknown') return { amount }

  for (let from = 0; from < words.length; from++) {
    for (let to = from; to < words.length && !isInRange(amountAt, { from, to }); to++) {
      const text = merchantText(body, words, { from, to }).toLowerCase()
      if (text === wanted) return { amount, merchant: { from, to } }
      if (text.length > wanted.length) break
    }
  }
  return { amount }
}

/** The field the taps go to: the one the user picked, else the first one not tagged. None when both are. */
export function activeField(tags: ExampleTags, picked?: TagField): TagField | undefined {
  if (picked) return picked
  if (tags.amount === undefined) return 'amount'
  if (!tags.merchant) return 'merchant'
  return undefined
}
