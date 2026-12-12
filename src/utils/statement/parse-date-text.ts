import { formatCalendarDate } from './format-calendar-date'

const TOKEN_RE = /yyyy|yy|MM|M|dd|d/g

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Strictly parse date text against a format such as "dd/MM/yy".
 * Tokens: d, dd, M, MM, yy (20yy), yyyy. Everything else must match literally.
 * Returns yyyy-MM-dd, or null when the text does not match or the date does not exist (31/02).
 */
export function parseDateText(value: string, format: string): string | null {
  const tokens: string[] = []
  let pattern = '^'
  let last = 0
  for (const match of format.matchAll(TOKEN_RE)) {
    const token = match[0]
    pattern += escapeRegExp(format.slice(last, match.index))
    pattern += token === 'yyyy' ? '(\\d{4})' : token.length === 2 ? '(\\d{2})' : '(\\d{1,2})'
    tokens.push(token)
    last = match.index + token.length
  }
  pattern += escapeRegExp(format.slice(last)) + '$'

  const match = new RegExp(pattern).exec(value.trim())
  if (!match) return null

  let day = 0
  let month = 0
  let year = 0
  tokens.forEach((token, i) => {
    const num = Number(match[i + 1])
    if (token.startsWith('d')) day = num
    else if (token.startsWith('M')) month = num
    else year = token === 'yy' ? 2000 + num : num
  })
  if (!day || !month || !year) return null

  const date = new Date(Date.UTC(year, month - 1, day))
  const roundTrips = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  return roundTrips ? formatCalendarDate(year, month, day) : null
}
