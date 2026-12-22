/**
 * Reads CSV text as a spreadsheet does (RFC 4180): a quoted cell may hold commas, doubled quotes and line breaks.
 * Rows end with CRLF; a leading byte order mark is dropped. For specs and device checks, not app code.
 */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let cells: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        cell += '"'
        i++
      } else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"') quoted = true
    else if (char === ',') {
      cells.push(cell)
      cell = ''
    } else if (char === '\r' && source[i + 1] === '\n') {
      cells.push(cell)
      rows.push(cells)
      cells = []
      cell = ''
      i++
    } else cell += char
  }
  if (cell !== '' || cells.length > 0) rows.push([...cells, cell])
  return rows
}
