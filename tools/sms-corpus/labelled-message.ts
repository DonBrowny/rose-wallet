/** What a message is, as the library that wrote it says. */
export type MessageClass = 'out' | 'in' | 'second' | 'none'

export const MESSAGE_CLASSES: readonly MessageClass[] = ['out', 'in', 'second', 'none']

/**
 * One labelled bank message, in the public data file (`public-messages.json`) and in a private replay's file. A value
 * that is left out is not stated; `null` says that the message has none.
 */
export interface LabelledMessage {
  /** Unique in its file. The public file's ids name the library's fixture: `A:` akhilnarang, `H:` harshsingh-io. */
  id: string
  /** The bank, card or wallet, in lower case. A private file may leave it out. */
  bank?: string
  body: string
  /**
   * `out`: a finished payment. `in`: money that came in, a card bill paid included. `second`: a second report of money
   * already told (completion, restatement, provisional). `none`: no money moved.
   */
  class: MessageClass
  /** The amount in `currency`. */
  amount?: number | null
  /** ISO code; INR when left out. */
  currency?: string
  /** The merchant or other side, as the message writes it. */
  merchant?: string | null
  /** The bank's reference: UPI RRN, IMPS, NEFT or RTGS number. */
  reference?: string | null
  /** The user's account or card, as the message writes it: its last digits count. */
  account?: string | null
}

/** A row of the public file, with where it comes from and what was changed in it. */
export interface PublicMessage extends LabelledMessage {
  bank: string
  source: 'akhilnarang' | 'harshsingh-io'
  /** The fixture's path in the library, at the commit in SOURCES.md. */
  fixture: string
  /** The sender the library gives, if any. */
  sender?: string
  /** A value the library's tests did not state, and where it was taken from. */
  filled?: string
  /** What was changed in the library's text, so that no number or address of a real person is in it. */
  changed?: string[]
}
