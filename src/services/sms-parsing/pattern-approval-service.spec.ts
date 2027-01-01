import { incrementPatternUsageByName, updatePatternTemplateByName } from '@/services/database/patterns-repository'
import { getUnmatchedSms } from '@/services/database/sms-messages-repository'
import type { ReviewTxn } from '@/types/sms-parsing'
import { setPatternSamplesByName } from '@/utils/mmkv/pattern-samples'
import { extractWithTemplate } from '@/utils/pattern/extract-with-template'
import { FormatApprovalError } from './format-approval-error'
import { PatternApprovalService } from './pattern-approval-service'

jest.mock('@/services/database/patterns-repository', () => ({
  updatePatternTemplateByName: jest.fn(),
  incrementPatternUsageByName: jest.fn(),
}))

jest.mock('@/services/database/sms-messages-repository', () => ({
  getUnmatchedSms: jest.fn().mockResolvedValue([]),
}))

jest.mock('@/utils/mmkv/pattern-samples', () => ({
  setPatternSamplesByName: jest.fn(),
}))

const mockUpdate = updatePatternTemplateByName as jest.Mock
const mockIncrementUsage = incrementPatternUsageByName as jest.Mock
const mockGetUnmatched = getUnmatchedSms as jest.Mock
const mockSetSamples = setPatternSamplesByName as jest.Mock

let nextId = 1
function makeSample(body: string, amount: number, merchant: string): ReviewTxn {
  return {
    smsId: nextId++,
    amount,
    type: 'debit',
    merchantRaw: merchant,
    bank: 'HDFC',
    date: nextId,
    sender: 'AD-HDFCBK-T',
    body,
  }
}

const samples = [
  makeSample(
    'Rs.250 debited from a/c **1234 on 15-08-25 to VPA swiggy@icici UPI Ref 987654321098. Avl Bal Rs.3,750.25',
    250,
    'swiggy@icici'
  ),
  makeSample(
    'Rs.1,500.00 debited from a/c **1234 on 16-08-25 to VPA zomato@hdfc UPI Ref 123456789012. Avl Bal Rs.2,250.25',
    1500,
    'zomato@hdfc'
  ),
]

describe('PatternApprovalService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockGetUnmatched.mockResolvedValue([])
  })

  it('builds, verifies, and saves the template', async () => {
    const result = await PatternApprovalService.approve('pattern-name', samples)

    expect(result.accuracy).toBe(1)
    expect(result.backlogMatches).toBe(0)
    expect(mockSetSamples).toHaveBeenCalledWith('pattern-name', samples)
    expect(mockUpdate).toHaveBeenCalledTimes(1)

    const [name, template] = mockUpdate.mock.calls[0]
    expect(name).toBe('pattern-name')
    expect(template).toContain('<AMT>')
    expect(template).toContain('<MERCHANT>')

    const fresh =
      'Rs.2,345.67 debited from a/c **1234 on 18-08-25 to VPA bigbasket@icici UPI Ref 111222333444. Avl Bal Rs.10,000.00'
    expect(extractWithTemplate(template, fresh)).toEqual({ amount: 2345.67, merchantRaw: 'bigbasket@icici' })
  })

  it('sweeps the residual queue and reports how many messages the pattern now reads', async () => {
    mockGetUnmatched.mockResolvedValue([
      {
        id: 1,
        sender: 'AD-HDFCBK-T',
        body: 'Rs.2,345.67 debited from a/c **1234 on 18-08-25 to VPA bigbasket@icici UPI Ref 111222333444. Avl Bal Rs.10,000.00',
        date: 1,
      },
      { id: 2, sender: 'BZ-SBIINB-T', body: 'ATM withdrawal of Rs.500 from card **9876 on 15-08-25', date: 2 },
    ])

    const result = await PatternApprovalService.approve('pattern-name', samples)

    expect(result.backlogMatches).toBe(1)
    expect(mockIncrementUsage).toHaveBeenCalledWith('pattern-name', 1)
  })

  it("approves ICICI's UPI debit, whose merchant stands beside the date, from three rightly tagged messages (#275)", async () => {
    // Synthetic messages in the bank's wording.
    const icici = (amount: string, date: string, merchant: string, ref: string) =>
      `ICICI Bank Acct XX000 debited for Rs ${amount} on ${date}; ${merchant} credited. UPI:${ref}. Call 18002662 for dispute. SMS BLOCK 000 to 5676700.`
    const three = [
      makeSample(icici('480.00', '09-May-26', 'DEMO CAFE', '612345678901'), 480, 'DEMO CAFE'),
      makeSample(icici('1,250.00', '12-Jun-26', 'CITY BOOKS', '623456789012'), 1250, 'CITY BOOKS'),
      makeSample(icici('75.50', '03-Jul-26', 'CORNER SHOP', '634567890123'), 75.5, 'CORNER SHOP'),
    ]

    const result = await PatternApprovalService.approve('icici-upi', three)

    expect(result.accuracy).toBe(1)
    const [, template] = mockUpdate.mock.calls[0]
    expect(extractWithTemplate(template, icici('99.00', '20-Oct-26', 'ASHA MEHTA', '698765432109'))).toEqual({
      amount: 99,
      merchantRaw: 'ASHA MEHTA',
    })
  })

  it('rejects an approval whose template cannot reproduce the samples', async () => {
    const bad = [makeSample('Paid Rs.99 to Blinkit', 12345, 'NotInMessage')]

    await expect(PatternApprovalService.approve('pattern-name', bad)).rejects.toThrow(FormatApprovalError)
    expect(mockUpdate).not.toHaveBeenCalled()
    expect(mockSetSamples).not.toHaveBeenCalled()
  })

  it('requires a name and at least one sample', async () => {
    await expect(PatternApprovalService.approve('', samples)).rejects.toThrow('Pattern name is required')
    await expect(PatternApprovalService.approve('pattern-name', [])).rejects.toThrow(
      'At least one reviewed sample is required'
    )
  })

  describe('a tagged example that Rose would read wrong (#278)', () => {
    const card = (amount: string, name: string, day: string, limit: string) =>
      `Rs.${amount} spent on card XX4412 at ${name} on ${day}-08-26. Avl Lmt Rs.${limit}`
    const first = () => makeSample(card('480.00', 'BLUE TOKAI', '18', '52,000.00'), 480, 'BLUE TOKAI')
    const second = () => makeSample(card('1,299.00', 'GREEN LEAF', '19', '50,701.00'), 1299, 'GREEN LEAF')
    const third = () => makeSample(card('75.00', 'BOOK NOOK', '20', '50,626.00'), 75, 'BOOK NOOK')
    const otherWording = (amount: number, name: string) =>
      makeSample(`Dear customer, INR ${amount} was paid to ${name} from your wallet. Thank you`, amount, name)
    const thirdWording = (amount: number, name: string) =>
      makeSample(`Your UPI payment of Rs ${amount} towards ${name} is successful`, amount, name)

    async function refusal(samples: ReviewTxn[]) {
      const error = await PatternApprovalService.approve('pattern-name', samples).catch((caught: unknown) => caught)
      expect(error).toBeInstanceOf(FormatApprovalError)
      return (error as FormatApprovalError).problem
    }

    function expectNothingWritten() {
      expect(mockUpdate).not.toHaveBeenCalled()
      expect(mockSetSamples).not.toHaveBeenCalled()
      expect(mockIncrementUsage).not.toHaveBeenCalled()
      expect(mockGetUnmatched).not.toHaveBeenCalled()
    }

    it('refuses one of three read with another amount, and names it with both amounts', async () => {
      const wrongAmount = { ...second(), amount: 50701 }

      expect(await refusal([first(), wrongAmount, third()])).toEqual({
        kind: 'wrong',
        field: 'amount',
        example: 1,
        tagged: 50701,
        read: 1299,
      })
      expectNothingWritten()
    })

    it('refuses one of three read with another merchant, and names it with both names', async () => {
      const wrongMerchant = { ...second(), merchantRaw: 'GREEN' }

      expect(await refusal([first(), wrongMerchant, third()])).toEqual({
        kind: 'wrong',
        field: 'merchant',
        example: 1,
        tagged: 'GREEN',
        read: 'GREEN LEAF',
      })
      expectNothingWritten()
    })

    it('names the odd one when two agree and the third is tagged with only a part of the name', async () => {
      const part = { ...first(), merchantRaw: 'BLUE' }

      expect(await refusal([second(), third(), part])).toEqual({
        kind: 'wrong',
        field: 'merchant',
        example: 2,
        tagged: 'BLUE',
        read: 'BLUE TOKAI',
      })
      expectNothingWritten()
    })

    it('names the first example read wrong when two are, as the template that reads the most right has it', async () => {
      const problem = await refusal([first(), { ...second(), merchantRaw: 'GREEN' }, { ...third(), amount: 50626 }])

      expect(problem).toMatchObject({ kind: 'wrong', field: 'merchant', example: 1 })
    })

    it('approves one of three unread, and says which one', async () => {
      const result = await PatternApprovalService.approve('pattern-name', [
        first(),
        second(),
        otherWording(310, 'TEA STALL'),
      ])

      expect(result.unread).toEqual([2])
      expect(mockUpdate).toHaveBeenCalledTimes(1)
    })

    it('says no example is unread when every one is read right', async () => {
      const result = await PatternApprovalService.approve('pattern-name', [first(), second(), third()])

      expect(result).toMatchObject({ accuracy: 1, unread: [] })
    })

    it('refuses two of three unread, and names both', async () => {
      expect(await refusal([first(), otherWording(310, 'TEA STALL'), thirdWording(95, 'BOOK NOOK')])).toEqual({
        kind: 'unread',
        examples: [1, 2],
      })
      expectNothingWritten()
    })

    it('names a wrong reading before an unread example', async () => {
      const problem = await refusal([first(), { ...second(), merchantRaw: 'GREEN' }, otherWording(310, 'TEA STALL')])

      expect(problem).toMatchObject({ kind: 'wrong', example: 1 })
    })

    it('chooses a candidate that reads none wrong over one that reads one wrong', async () => {
      // The first example's template reads the second's merchant as "BLUE TOKAI HOUSE", where "TOKAI HOUSE" is
      // tagged. The second's keeps "BLUE" as text: it reads the first not at all, and the second right.
      const samples = [second(), makeSample(card('260.00', 'BLUE TOKAI HOUSE', '21', '50,366.00'), 260, 'TOKAI HOUSE')]

      const result = await PatternApprovalService.approve('pattern-name', samples)

      expect(result).toMatchObject({ accuracy: 0.5, unread: [0] })
      const [, template] = mockUpdate.mock.calls[0]
      expect(extractWithTemplate(template, samples[1].body)).toEqual({ amount: 260, merchantRaw: 'TOKAI HOUSE' })
    })
  })
})
