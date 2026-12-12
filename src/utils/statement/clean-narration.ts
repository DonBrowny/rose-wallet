import type { StatementCell } from './types'

/**
 * Join a wrapped narration cell. Line breaks are removed without adding a space, because
 * banks wrap mid-word ("ASHA ST\nORES"). SBI also pads every line with one leading space,
 * even inside a word ("…/gpa\n y-12345"), so one space right after a break is dropped too.
 * Any further whitespace is a real gap and is collapsed to one space.
 */
export function cleanNarration(value: StatementCell): string {
  return String(value ?? '')
    .replace(/\r?\n ?/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}
