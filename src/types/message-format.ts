import type { FormatDecider, PatternStatus } from '@/db/schema'

/** A group of bank messages with the same layout: a row of `patterns`, with what is known of its messages. */
export interface MessageFormat {
  id: number
  status: PatternStatus
  /** Who decided about it: the user, Rose after three Adds that it read right (#282), or nobody yet. */
  decidedBy?: FormatDecider | null
  /**
   * It is in use, and the three newest of its messages are completed spends that no format reads (#283): the bank
   * changed its words. Worked out each time it is shown.
   */
  stoppedReading?: boolean
  /** The layout, with the amount and the merchant as placeholders. */
  template: string
  /** Who sent the latest message: "AD-HDFCBK-S". Missing when the format has no message Rose can read. */
  sender?: string
  /** The latest message, as it arrived. */
  example?: string
  /** How many messages it has, and the dates of the first and the last. */
  messages: number
  from?: Date
  to?: Date
}

/** A message of a format, with what the format reads from it. No amount: the format cannot read it. */
export interface FormatMessage {
  id: number
  sender: string
  body: string
  date: Date
  amount?: number
  merchant?: string
}

export interface MessageFormatDetail extends MessageFormat {
  /** The key of its samples (pattern-samples). */
  name: string
  /** Its latest messages, newest first. */
  latest: FormatMessage[]
}
