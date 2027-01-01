import { incrementPatternUsageByName, updatePatternTemplateByName } from '@/services/database/patterns-repository'
import { getUnmatchedSms } from '@/services/database/sms-messages-repository'
import type { ReviewTxn } from '@/types/sms-parsing'
import { setPatternSamplesByName } from '@/utils/mmkv/pattern-samples'
import { extractWithTemplate } from '@/utils/pattern/extract-with-template'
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

    await expect(PatternApprovalService.approve('pattern-name', bad)).rejects.toThrow(
      'Could not build a template that reproduces the reviewed samples'
    )
    expect(mockUpdate).not.toHaveBeenCalled()
    expect(mockSetSamples).not.toHaveBeenCalled()
  })

  it('requires a name and at least one sample', async () => {
    await expect(PatternApprovalService.approve('', samples)).rejects.toThrow('Pattern name is required')
    await expect(PatternApprovalService.approve('pattern-name', [])).rejects.toThrow(
      'At least one reviewed sample is required'
    )
  })
})
