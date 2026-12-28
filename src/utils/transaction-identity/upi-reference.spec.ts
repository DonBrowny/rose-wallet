import { upiReference } from './upi-reference'

const REF = '412345678901'
const NEFT = 'EXMPN24096000001'

describe('upiReference', () => {
  it.each([
    ['a receipt', 'screenshot', []],
    ['a message that names UPI', 'sms', [`Rs.350 debited, trf to A SHOP. UPI Ref No ${REF}`]],
    [
      'a message that names no way to pay',
      'sms',
      [`Your A/c X1234 debited by Rs350, transfer to A SHOP Ref No ${REF}`],
    ],
    ['a statement line', 'statement', [`UPI/DR/${REF}/A SHOP/a@okexample`]],
    ['a credit card on UPI', 'sms', [`Rs.350 spent on Credit Card XX1234 at A SHOP via UPI. Ref ${REF}`]],
    ['a typed expense, which has no text', 'manual', [undefined, undefined]],
  ] as const)('is the number of %s', (_what, source, texts) => {
    expect(upiReference({ refNumber: REF, source, texts })).toBe(REF)
  })

  it.each([
    ['an NEFT or RTGS number', NEFT, 'statement', [`NEFT DR-EXMP0000002-A LANDLORD-${NEFT}`]],
    ['an NEFT or RTGS number without its text', NEFT, 'manual', []],
    ['an NEFT payment with a number of 12 digits', REF, 'sms', [`NEFT of Rs.350 to A SHOP. Ref ${REF}`]],
    ['IMPS', REF, 'statement', [`IMPS-${REF}-A USER-EXMP-RENT`]],
    [
      'IMPS in a message that names UPI for another reason',
      REF,
      'sms',
      [`IMPS Ref ${REF}. SMS BLOCK UPI to 5432109876`],
    ],
    ['IMPS in the message linked to a statement line', REF, 'statement', ['A USER RENT', `IMPS Ref ${REF}`]],
    ['a card', REF, 'sms', [`Rs.350 spent on Debit Card XX1234 at A SHOP. Ref ${REF}`]],
    ['a debit card on a statement', REF, 'statement', [`ME DC SI 416021XXXXXX1234 A SHOP ${REF}`]],
    ['a card with no space after POS', REF, 'statement', ['POS416021XXXXXX1234 A SHOP']],
    ['a withdrawal at the bank’s own ATM', REF, 'statement', ['ATW-416021XXXXXX1234-EXMP0001-A TOWN']],
    ['a withdrawal at another bank’s ATM', REF, 'statement', ['NWD-416021XXXXXX1234-EXMP0002-A TOWN']],
    ['a withdrawal with another code', REF, 'statement', ['EAW-416021XXXXXX1234-EXMP0003-A TOWN']],
    ['a bill paid in net banking', REF, 'statement', ['IB BILLPAY DR-EXMPL1-416021XXXXXX1234']],
    ['a transfer inside the bank', REF, 'statement', ['50100000000001-TPT-RENT-A LANDLORD']],
    ['a statement line that can’t be read', REF, 'statement', [undefined]],
    ['a cheque number', '123456789', 'statement', ['CHQ PAID A SHOP']],
    ['a shorter number that nothing says is UPI', '123456789', 'statement', ['TRF TO A SHOP']],
    ['a longer number', '1234567890123', 'statement', ['UPI/A SHOP']],
    ['a short number, on a receipt too', '1234', 'screenshot', []],
    ['no number', null, 'screenshot', []],
  ] as const)('is not there for %s', (_what, refNumber, source, texts) => {
    expect(upiReference({ refNumber, source, texts })).toBeNull()
  })

  it('has the zeros again that the receipt shows and the database leaves out', () => {
    expect(upiReference({ refNumber: '41234567890', source: 'screenshot', texts: [] })).toBe('041234567890')
    expect(upiReference({ refNumber: '1234567890', source: 'sms', texts: ['UPI Ref No 001234567890'] })).toBe(
      '001234567890'
    )
  })
})
