import { buildTemplateFromLabels, candidateTemplates, readExamples } from './build-template-from-labels'
import { extractWithTemplate } from './extract-with-template'

describe('buildTemplateFromLabels', () => {
  const samples = [
    {
      body: 'Rs.250 debited from a/c **1234 on 15-08-25 to VPA swiggy@icici UPI Ref 987654321098. Avl Bal Rs.3,750.25',
      amount: 250,
      merchant: 'swiggy@icici',
    },
    {
      body: 'Rs.1,500.00 debited from a/c **1234 on 16-08-25 to VPA zomato@hdfc UPI Ref 123456789012. Avl Bal Rs.2,250.25',
      amount: 1500,
      merchant: 'zomato@hdfc',
    },
    {
      body: 'Rs.99 debited from a/c **1234 on 17-08-25 to VPA blinkit@ybl UPI Ref 555666777888. Avl Bal Rs.2,151.25',
      amount: 99,
      merchant: 'blinkit@ybl',
    },
  ]

  it('builds a template that reproduces every sample, including comma amounts', () => {
    const built = buildTemplateFromLabels(samples)

    expect(built).not.toBeNull()
    expect(built!.accuracy).toBe(1)
    expect(built!.template).toContain('<AMT>')
    expect(built!.template).toContain('<MERCHANT>')

    for (const sample of samples) {
      const extraction = extractWithTemplate(built!.template, sample.body)
      expect(extraction?.amount).toBe(sample.amount)
      expect(extraction?.merchantRaw).toBe(sample.merchant)
    }
  })

  it('extracts from a new message of the same template', () => {
    const built = buildTemplateFromLabels(samples)
    const fresh =
      'Rs.2,345.67 debited from a/c **1234 on 18-08-25 to VPA bigbasket@icici UPI Ref 111222333444. Avl Bal Rs.10,000.00'
    expect(extractWithTemplate(built!.template, fresh)).toEqual({
      amount: 2345.67,
      merchantRaw: 'bigbasket@icici',
    })
  })

  it('works with amount-only labels', () => {
    const built = buildTemplateFromLabels([
      { body: 'ATM withdrawal of Rs.500 from card **9876 on 15-08-25', amount: 500 },
    ])
    expect(built?.accuracy).toBe(1)
    expect(extractWithTemplate(built!.template, 'ATM withdrawal of Rs.2,000 from card **9876 on 20-08-25')).toEqual({
      amount: 2000,
    })
  })

  describe('a merchant the bank writes with more spaces', () => {
    const wording = (amount: string, name: string, ref: string) =>
      `Rs.${amount} spent on card XX4412 at ${name} on 18-08-26. Ref ${ref}. Avl Lmt Rs.52,000.00`

    it.each([
      ['two spaces', 'DEMO  CAFE'],
      ['eight spaces', 'DEMO        CAFE'],
      ['a line break', 'DEMO\nCAFE'],
    ])('approves a name with %s, and reads its example and the next message', (_, name) => {
      const body = wording('480.00', name, '55210934')
      const built = buildTemplateFromLabels([{ body, amount: 480, merchant: name }])

      expect(built?.accuracy).toBe(1)
      expect(built!.template).toBe(
        'Rs.<AMT> spent on card XX4412 at <MERCHANT> on 18-08-26. Ref 55210934. Avl Lmt Rs.52,000.00'
      )
      expect(extractWithTemplate(built!.template, body)).toEqual({ amount: 480, merchantRaw: 'DEMO CAFE' })
      expect(extractWithTemplate(built!.template, wording('1,250.50', 'DEMO VENDOR  INC', '77120045'))).toEqual({
        amount: 1250.5,
        merchantRaw: 'DEMO VENDOR INC',
      })
    })

    it('approves a name tagged with its spaces and one read without them', () => {
      const built = buildTemplateFromLabels([
        { body: wording('480.00', 'DEMO  CAFE', '55210934'), amount: 480, merchant: 'DEMO  CAFE' },
        { body: wording('90.00', 'DEMO  CAFE', '55210935'), amount: 90, merchant: 'DEMO CAFE' },
      ])
      expect(built?.accuracy).toBe(1)
    })

    it.each([
      ['a letter', 'DEMO CAFF'],
      ['a word', 'DEMO CAFE 2'],
      ['a missing space', 'DEMOCAFE'],
    ])('still counts a label that differs by %s as a miss', (_, label) => {
      const reads = { body: wording('480.00', 'DEMO  CAFE', '55210934'), amount: 480, merchant: 'DEMO  CAFE' }
      const differs = { body: wording('90.00', 'DEMO  CAFE', '55210935'), amount: 90, merchant: label }
      expect(buildTemplateFromLabels([reads, differs])?.accuracy).toBe(0.5)
      expect(buildTemplateFromLabels([differs])?.accuracy).toBe(0)
    })
  })

  it('returns null for no samples', () => {
    expect(buildTemplateFromLabels([])).toBeNull()
  })

  describe('what a template makes of each example (#278)', () => {
    const template = 'Rs.<AMT> spent on card XX4412 at <MERCHANT> on 18-08-26. Avl Lmt Rs.52,000.00'
    const card = (amount: string, name: string) =>
      `Rs.${amount} spent on card XX4412 at ${name} on 19-08-26. Avl Lmt Rs.50,701.00`

    it('says right, wrong with the value tagged and read, or unread', () => {
      expect(
        readExamples(template, [
          { body: card('480.00', 'BLUE TOKAI'), amount: 480, merchant: 'BLUE  tokai' },
          { body: card('480.00', 'BLUE TOKAI'), amount: 50701, merchant: 'BLUE TOKAI' },
          { body: card('480.00', 'BLUE TOKAI'), amount: 480, merchant: 'BLUE' },
          { body: 'Dear customer, INR 310 was paid to TEA STALL from your wallet', amount: 310, merchant: 'TEA STALL' },
        ])
      ).toEqual([
        { kind: 'right' },
        { kind: 'wrong', field: 'amount', tagged: 50701, read: 480 },
        { kind: 'wrong', field: 'merchant', tagged: 'BLUE', read: 'BLUE TOKAI' },
        { kind: 'unread' },
      ])
    })

    it('says so when the template reads no merchant where one is tagged', () => {
      const noMerchant = 'Rs.<AMT> spent on card XX4412 at BLUE TOKAI on 18-08-26. Avl Lmt Rs.52,000.00'
      expect(
        readExamples(noMerchant, [{ body: card('480.00', 'BLUE TOKAI'), amount: 480, merchant: 'TOKAI' }])
      ).toEqual([{ kind: 'wrong', field: 'merchant', tagged: 'TOKAI', read: null }])
    })

    it('gives one candidate per example, in their order, with its readings', () => {
      const candidates = candidateTemplates([
        { body: card('480.00', 'BLUE TOKAI'), amount: 480, merchant: 'BLUE TOKAI' },
        { body: card('480.00', 'BLUE TOKAI'), amount: 480, merchant: 'BLUE' },
      ])
      expect(candidates.map(({ accuracy }) => accuracy)).toEqual([0.5, 0.5])
      expect(candidates[0].readings[1]).toMatchObject({ kind: 'wrong', field: 'merchant' })
      // Among equals the earliest example's wins, as before.
      expect(
        buildTemplateFromLabels([
          { body: card('480.00', 'BLUE TOKAI'), amount: 480, merchant: 'BLUE TOKAI' },
          { body: card('480.00', 'BLUE TOKAI'), amount: 480, merchant: 'BLUE' },
        ])?.template
      ).toBe(candidates[0].template)
    })
  })
})
