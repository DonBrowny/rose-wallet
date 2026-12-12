import { readMeta } from './read-meta'

describe('readMeta', () => {
  it('takes the text after ":" in the label cell', () => {
    expect(readMeta([['Customer ID : SAMPLE123']], 1, [{ field: 'customerId', label: 'Customer ID' }])).toEqual({
      customerId: 'SAMPLE123',
    })
  })

  it('falls back to the next non-empty cell to the right, skipping lone ":" cells', () => {
    const rows = [
      ['Account Name', ':', 'Test User'],
      ['Branch :', null, '', 'Sample Nagar'],
    ]
    const fields = [
      { field: 'holder', label: 'account name' },
      { field: 'branch', label: 'Branch' },
    ]

    expect(readMeta(rows, 2, fields)).toEqual({ holder: 'Test User', branch: 'Sample Nagar' })
  })

  it('keeps the last 4 digits of accountNumber', () => {
    expect(
      readMeta([[null, 'Account No :00000000004321   PRIME']], 1, [{ field: 'accountNumber', label: 'Account No' }])
    ).toEqual({
      accountNumber: '4321',
    })
    expect(
      readMeta([['Account Number', 'XXXX XXXX 9876']], 1, [{ field: 'accountNumber', label: 'Account Number' }])
    ).toEqual({
      accountNumber: '9876',
    })
  })

  it('reads SBI-style "Label  :  value" cells and ignores labels that only share a prefix word', () => {
    const rows = [['Account Status  :  OPEN', 'Account Number  :  00000099998888']]

    expect(readMeta(rows, 1, [{ field: 'accountNumber', label: 'Account Number' }])).toEqual({ accountNumber: '8888' })
  })

  it('skips a label without a usable value and keeps searching', () => {
    const rows = [['Account No', 'not given'], ['Account No: 00001234']]

    expect(readMeta(rows, 2, [{ field: 'accountNumber', label: 'Account No' }])).toEqual({ accountNumber: '1234' })
  })

  it('only reads rows above the header', () => {
    expect(readMeta([['Header'], ['Branch: Below']], 0, [{ field: 'branch', label: 'Branch' }])).toEqual({})
  })

  it('omits fields it cannot find', () => {
    expect(readMeta([['Something else']], 1, [{ field: 'branch', label: 'Branch' }])).toEqual({})
  })
})
