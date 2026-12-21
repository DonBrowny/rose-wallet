import { StyleSheet } from 'react-native-unistyles'

/**
 * The values a message can have tagged. The amount and the merchant are drawn alike, as the screens draw them.
 * any is what may differ from one message of a format to the next: only in a template.
 */
export type MessageTag = 'amount' | 'merchant' | 'any'

export interface MessageValues {
  amount?: string
  merchant?: string
}

export interface MessagePart {
  text: string
  /** A tagged part is drawn as one highlighted span. Leave it out for the rest of the message. */
  tag?: MessageTag
}

export interface TaggedSpan {
  tag: MessageTag
  start: number
  end: number
}

interface Run {
  text: string
  tag?: MessageTag
}

/**
 * What the message is drawn as: words, and line breaks where the message has a new line. A word is
 * one or more runs with no space between them, such as "Rs." and a tagged "480.00"; it never breaks
 * across lines.
 */
export type MessageItem = { kind: 'word'; runs: Run[] } | { kind: 'break' }

/** Splits the parts of a message into words and line breaks. A tagged part is one run, spaces and all. */
export function messageItems(parts: MessagePart[]): MessageItem[] {
  const items: MessageItem[] = []
  let runs: Run[] = []

  function endWord() {
    if (runs.length > 0) items.push({ kind: 'word', runs })
    runs = []
  }

  for (const part of parts) {
    if (part.tag) {
      if (part.text.length > 0) runs.push({ text: part.text, tag: part.tag })
      continue
    }
    for (const [token] of part.text.matchAll(/\s+|\S+/g)) {
      if (/\S/.test(token)) {
        runs.push({ text: token })
        continue
      }
      endWord()
      const newLines = token.match(/\n/g)?.length ?? 0
      for (let i = 0; i < newLines; i++) items.push({ kind: 'break' })
    }
  }
  endWord()
  return items
}

/**
 * The parts of a message with the given values tagged: the first place each value appears. A value
 * that is not in the message, or that overlaps a value tagged before it, is left untagged.
 */
export function tagMessage(body: string, values: MessageValues): MessagePart[] {
  const spans: TaggedSpan[] = []

  for (const [tag, value] of Object.entries(values) as [keyof MessageValues, string | undefined][]) {
    if (!value) continue
    const start = body.indexOf(value)
    if (start < 0) continue
    const end = start + value.length
    if (spans.some((span) => start < span.end && span.start < end)) continue
    spans.push({ tag, start, end })
  }
  return tagSpans(body, spans)
}

/** The parts of a message with the given places tagged. They may come in any order, and may not overlap. */
export function tagSpans(body: string, spans: readonly TaggedSpan[]): MessagePart[] {
  const parts: MessagePart[] = []
  let at = 0
  for (const span of [...spans].sort((a, b) => a.start - b.start)) {
    if (span.start > at) parts.push({ text: body.slice(at, span.start) })
    parts.push({ text: body.slice(span.start, span.end), tag: span.tag })
    at = span.end
  }
  if (at < body.length) parts.push({ text: body.slice(at) })
  return parts
}

// IBM Plex Mono draws a space 0.6 of its size wide: 7 at the mono token's 12.
export const WORD_GAP = 7

// From the Atoms board and design-handoff/html/screens/16-Message-formats.html: a surfaceInset well,
// 10 by 11 padding, 11 px mono text in textSubtle (the mono token, 12) about 21 apart, tagged values
// on surfaceSelected in brandOnSelected with 1 by 4 padding. The board draws the amount and the
// merchant in category colours; the screens draw both in surfaceSelected, and the screens win. The
// screens round a tag 4; the nearest theme radius is sm (6).
export const styles = StyleSheet.create((theme) => ({
  message: (well: boolean) => ({
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: WORD_GAP,
    rowGap: 4,
    ...(well
      ? {
          paddingVertical: 10,
          paddingHorizontal: 11,
          borderRadius: theme.radius.md,
          backgroundColor: theme.colors.surfaceInset,
        }
      : {}),
  }),
  // A word wider than the message (a web address, a long merchant) wraps inside it.
  word: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
  },
  run: {
    flexShrink: 1,
  },
  lineBreak: {
    width: '100%',
    height: 0,
  },
  // In a template a tag has an edge (16, 18): brandEdge, or lineStrong and no fill for "any value".
  tag: (tag: MessageTag, template: boolean) => ({
    flexShrink: 1,
    paddingVertical: 1,
    paddingHorizontal: template ? 6 : 4,
    borderRadius: theme.radius.sm,
    borderWidth: template ? 1 : 0,
    borderColor: tag === 'any' ? theme.colors.lineStrong : theme.colors.brandEdge,
    backgroundColor: tag === 'any' ? undefined : theme.colors.surfaceSelected,
  }),
  tagText: (tag: MessageTag) => ({
    color: tag === 'any' ? theme.colors.textSubtle : theme.colors.brandOnSelected,
  }),
}))
