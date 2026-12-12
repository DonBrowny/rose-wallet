import type { StatementCell } from './types'

/**
 * Join a wrapped narration cell. Line breaks are removed without adding a space,
 * because some banks wrap mid-word ("ASHA ST\nORES"); then whitespace is collapsed.
 */
export function cleanNarration(value: StatementCell): string {
  return String(value ?? '')
    .replace(/\r?\n\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}
