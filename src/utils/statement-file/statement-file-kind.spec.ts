import { statementFileKind } from './statement-file-kind'

describe('statementFileKind', () => {
  it('names the kind of statement file', () => {
    expect(statementFileKind('may.CSV ')).toBe('CSV')
    expect(statementFileKind('may.xlsx')).toBe('Excel')
    expect(statementFileKind('may.xls')).toBe('Excel')
  })
})
