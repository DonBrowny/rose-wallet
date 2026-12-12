import type { StatementCell } from './types'

/**
 * Join a wrapped narration cell. Line breaks are removed without adding a space,
 * because some banks wrap mid-word ("ASHA ST\nORES"); a space already next to the break
 * is kept, because others wrap at a word boundary ("UPI\n X-123"). Then whitespace is collapsed.
 */
export function cleanNarration(value: StatementCell): string {
  return String(value ?? '')
    .replace(/\r?\n/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}
