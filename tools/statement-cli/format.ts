const MONEY = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function money(value: number): string {
  return MONEY.format(value)
}

/** Last digits of an account, never more than 4. */
export function maskAccount(account: string | null | undefined): string {
  return account ? `••${account.slice(-4)}` : '(none)'
}

export function truncate(text: string, length: number): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length <= length ? flat : `${flat.slice(0, length - 1)}…`
}

export function calendarDate(date: Date | null): string {
  if (!date) return '????-??-??'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Rows of cells as left-aligned columns; numeric-looking cells are right-aligned. */
export function table(rows: string[][], indent = '  '): string[] {
  const widths: number[] = []
  for (const row of rows) row.forEach((cell, i) => (widths[i] = Math.max(widths[i] ?? 0, cell.length)))
  return rows.map(
    (row) =>
      indent +
      row
        .map((cell, i) => (/^[-\d,.#]+$/.test(cell) ? cell.padStart(widths[i]) : cell.padEnd(widths[i])))
        .join('  ')
        .trimEnd()
  )
}
