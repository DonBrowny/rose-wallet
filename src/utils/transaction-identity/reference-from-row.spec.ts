import { referenceFromRow } from './reference-from-row'

// Synthetic refs only.
describe('referenceFromRow', () => {
  it('takes a normalized reference from the ref column', () => {
    expect(referenceFromRow('0000412345678901', 'UPI/DR/412345678999/SUNRISE DAIRY/EXMP')).toBe('412345678901')
  })

  it('takes an upper-case UTR from the ref column', () => {
    expect(referenceFromRow('exmpn52026033100001', '')).toBe('EXMPN52026033100001')
  })

  it('reads the narration when the ref column gives nothing', () => {
    expect(referenceFromRow('', 'UPI/DR/412345678901/SUNRISE DAIRY/EXMP')).toBe('412345678901')
    expect(referenceFromRow('TRANSFER TO 0000000', 'UPI/DR/412345678901/SUNRISE DAIRY/EXMP')).toBe('412345678901')
    expect(referenceFromRow(null, 'NEFT CR-EXMP0000001-EXAMPLE LTD-EXMPN52026033100001')).toBe('EXMPN52026033100001')
  })

  it('returns undefined when neither has one', () => {
    expect(referenceFromRow(undefined, 'POS 1234XXXXXX5678 CITY BOOKS')).toBeUndefined()
  })
})
