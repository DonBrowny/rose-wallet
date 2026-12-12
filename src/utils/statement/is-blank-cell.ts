import type { StatementCell } from './types'

export function isBlankCell(value: StatementCell): boolean {
  return value === null || value === undefined || String(value).trim() === ''
}
