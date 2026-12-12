import type { StatementCell } from './types'

/** Trim, collapse whitespace and lowercase a cell, so header labels compare loosely. */
export function normalizeLabel(value: StatementCell): string {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
}
