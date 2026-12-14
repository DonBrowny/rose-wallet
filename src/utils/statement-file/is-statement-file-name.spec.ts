import { isStatementFileName } from './is-statement-file-name'

describe('isStatementFileName', () => {
  it.each(['statement.xls', 'Statement.XLSX', 'export.csv', ' padded.csv '])('accepts %s', (name) => {
    expect(isStatementFileName(name)).toBe(true)
  })

  it.each(['statement.pdf', 'notes.txt', 'xls', 'statement.xls.zip', ''])('rejects %s', (name) => {
    expect(isStatementFileName(name)).toBe(false)
  })
})
