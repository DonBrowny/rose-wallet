import { SMSDataExtractor } from '@/services/sms-parsing/sms-data-extractor-service'
import { buildTemplateFromLabels } from './build-template-from-labels'
import { extractWithTemplate } from './extract-with-template'
import { findMerchantPlace, MAX_PLACE_SAMPLES } from './merchant-place'
import { reconcileGroupSamples } from './reconcile-group-samples'

// Made-up messages only, in the banks' wording. The generic reader knows no shop after "towards".
const towards = (amount: string, name: string, date = '01-12-26') =>
  `Rs.${amount} debited from A/c XX1234 on ${date} towards ${name}. Avl Bal Rs.9,750.00 -DEMO BANK`
const amountOf = (body: string) => SMSDataExtractor.extract(body, 'expense').amount?.value ?? 0

/** A group as a scan drafts it: each message with its first reading. */
function group(bodies: string[]) {
  return bodies.map((body) => {
    const fields = SMSDataExtractor.extract(body, 'expense')
    return { body, amount: fields.amount?.value ?? 0, merchantRaw: fields.merchant ?? '' }
  })
}

/** The draft as it was before #277: the template that reads the most messages right. */
function draftBefore(bodies: string[]): string | undefined {
  return buildTemplateFromLabels(
    group(bodies).map(({ body, amount, merchantRaw }) => ({ body, amount, merchant: merchantRaw || undefined }))
  )?.template
}

function place(bodies: string[]) {
  return findMerchantPlace(bodies.map((body) => ({ body, amount: amountOf(body) })))
}

describe('findMerchantPlace', () => {
  const shops = [
    towards('250.00', 'DEMO CAFE'),
    towards('99.00', 'KAVERI STORES', '02-12-26'),
    towards('1,200.00', 'ZED MART', '03-12-26'),
  ]

  it('is needed: the generic reader finds no shop after "towards", so the draft takes one shop’s name for text', () => {
    expect(group(shops).map(({ merchantRaw }) => merchantRaw)).toEqual(['', '', ''])
    expect(draftBefore(shops)).not.toContain('<MERCHANT>')
  })

  it('puts the merchant where the messages differ, and reads all three and a fourth with their merchants', () => {
    const template = place(shops)

    expect(template).toBe(
      'Rs.<AMT> debited from A/c XX1234 on 01-12-26 towards <MERCHANT>. Avl Bal Rs.9,750.00 -DEMO BANK'
    )
    const fourth = towards('42.50', 'NEW LEAF BOOKS', '28-12-26').replace('9,750.00', '1,020.40')
    expect([...shops, fourth].map((body) => extractWithTemplate(template!, body))).toEqual([
      { amount: 250, merchantRaw: 'DEMO CAFE' },
      { amount: 99, merchantRaw: 'KAVERI STORES' },
      { amount: 1200, merchantRaw: 'ZED MART' },
      { amount: 42.5, merchantRaw: 'NEW LEAF BOOKS' },
    ])
  })

  it('gives the draft of the group that place, with each message’s merchant filled in', () => {
    const { template, samples } = reconcileGroupSamples(group(shops))

    expect(template).toContain('towards <MERCHANT>.')
    expect(samples.map(({ amount, merchantRaw }) => [amount, merchantRaw])).toEqual([
      [250, 'DEMO CAFE'],
      [99, 'KAVERI STORES'],
      [1200, 'ZED MART'],
    ])
  })

  describe('proposes nothing, and the draft stays as it is today, when', () => {
    const cases: [string, string[]][] = [
      ['the group has one message', [towards('250.00', 'DEMO CAFE')]],
      [
        'all its messages name the same shop',
        [
          towards('250.00', 'DEMO CAFE'),
          towards('99.00', 'DEMO CAFE', '02-12-26'),
          towards('10.00', 'DEMO CAFE', '09-12-26'),
        ],
      ],
      [
        'more than one run of words differs',
        [
          towards('250.00', 'DEMO CAFE'),
          towards('99.00', 'KAVERI STORES', '02-12-26').replace('from A/c', 'out of A/c'),
        ],
      ],
      [
        'the run says what happened to the money',
        [towards('250.00', 'DEMO CAFE'), towards('99.00', 'DEMO CAFE', '02-12-26').replace('debited', 'reversed')],
      ],
      [
        'the run is an account',
        [towards('250.00', 'DEMO CAFE'), towards('99.00', 'DEMO CAFE', '02-12-26').replace('A/c', 'Card')],
      ],
      [
        'the run is a bank’s own name',
        [towards('250.00', 'DEMO CAFE'), towards('99.00', 'DEMO CAFE', '02-12-26').replace('-DEMO BANK', '-HDFC')],
      ],
      [
        'the run is a payment channel',
        ['UPI', 'IMPS', 'NEFT'].map(
          (via, at) => `Rs.${at + 1}50.00 debited via ${via} from A/c XX1234 on 0${at + 1}-12-26. Avl Bal Rs.9,750.00`
        ),
      ],
      [
        'the run is a channel at the end of the message',
        ['UPI', 'NACH'].map((via, at) => `Rs.${at + 1}50.00 debited from A/c XX1234 on 0${at + 1}-12-26 via ${via}.`),
      ],
      [
        'the run says where the payment stands',
        ['initiated', 'completed', 'approved', 'authorised'].map(
          (status, at) => `Your payment of Rs.${at + 1}50.00 from A/c XX1234 is ${status} on 0${at + 1}-12-26.`
        ),
      ],
      [
        'the run is the kind of purchase',
        ['online', 'offline'].map(
          (kind, at) => `Rs.${at + 1}50.00 debited from A/c XX1234 on 0${at + 1}-12-26 for ${kind} purchase.`
        ),
      ],
      [
        'the run is a day of the week, though the shop is the same',
        ['Monday', 'Tuesday'].map(
          (day, at) => `Rs.${at + 1}50.00 debited from A/c XX1234 on ${day} towards DEMO CAFE. Avl Bal Rs.9,750.00`
        ),
      ],
      [
        'the run is a reference of letters only, though the shop is the same',
        ['ABCDEF', 'GHIJKL'].map(
          (ref, at) => `Rs.${at + 1}50.00 debited from A/c XX1234 on 0${at + 1}-12-26 towards DEMO CAFE. Ref ${ref}.`
        ),
      ],
    ]

    it.each(cases)('%s', (_, bodies) => {
      expect(place(bodies)).toBeNull()
      expect(reconcileGroupSamples(group(bodies)).template).toBe(draftBefore(bodies))
    })

    it('the new template reads fewer of the messages than the draft', () => {
      // Three messages of one shop in one wording, and two shops in another: the draft reads the three, a place in the
      // other wording none of them.
      const same = [1, 2, 3].map(
        (day) => `Rs.${day}0.00 withdrawn from Card XX1234 on 0${day}-12-26 towards CITY PARKING. Avl Lmt Rs.5,000.00`
      )
      const bodies = [...same, towards('250.00', 'DEMO CAFE'), towards('99.00', 'KAVERI STORES', '02-12-26')]

      expect(place(bodies)).toContain('towards <MERCHANT>')
      const { template, samples } = reconcileGroupSamples(group(bodies))
      expect(template).toBe(draftBefore(bodies))
      expect(template).toContain('CITY PARKING')
      expect(samples.slice(0, 3).map(({ amount }) => amount)).toEqual([10, 20, 30])
    })
  })

  it('never takes "debited" or "credited" for the merchant', () => {
    const moved = (verb: string, amount: string) =>
      `A/c XX1234 ${verb} with Rs.${amount} on 01-12-26 towards DEMO CAFE. Avl Bal Rs.9,750.00 -DEMO BANK`
    const bodies = [moved('debited', '250.00'), moved('credited', '99.00'), moved('debited', '10.00')]

    expect(place(bodies)).toBeNull()
    expect(reconcileGroupSamples(group(bodies)).template).not.toContain('<MERCHANT>')
  })

  it('lets the messages of one wording decide, at least two of them, in a group with a second wording', () => {
    const other = `Rs.75.00 paid by Card XX1234 on 04-12-26 to TEA HOUSE. Avl Lmt Rs.5,000.00 -DEMO BANK`
    const template = place([other, ...shops.slice(0, 2)])

    expect(template).toContain('towards <MERCHANT>.')
    expect(place([other, shops[0]])).toBeNull()
  })

  it('takes the words that differ when two names share one: the user tags the rest on the teaching screen', () => {
    const two = [towards('250.00', 'DEMO FOODS'), towards('99.00', 'KAVERI FOODS', '02-12-26')]
    expect(place(two)).toContain('towards <MERCHANT> FOODS.')

    // A third name that shares nothing: the place is where any of them differs.
    expect(place([...two, towards('10.00', 'ZED MART', '03-12-26')])).toContain('towards <MERCHANT>.')
  })

  it('puts the place after a number that changes and is glued to the name', () => {
    const imps = (amount: string, mobile: string, name: string) =>
      `Your a/c XX1234 is credited by Rs.${amount} on 01-12-26 by a/c linked to mobile ${mobile}-${name} (IMPS Ref# 100000000010)`
    const bodies = [imps('100.00', '9XXXXXX000', 'Mr Sample Name'), imps('2.00', '1XXXXXX111', 'EXAMPLE RIDES')]
    const template = place(bodies)

    expect(template).toContain('mobile 9XXXXXX000-<MERCHANT> (IMPS')
    expect(bodies.map((body) => extractWithTemplate(template!, body)?.merchantRaw)).toEqual([
      'Mr Sample Name',
      'EXAMPLE RIDES',
    ])
  })

  it(`compares ${MAX_PLACE_SAMPLES} messages, each of another text`, () => {
    expect(MAX_PLACE_SAMPLES).toBe(10)
    // Twelve of one shop on other days are one text: the two other shops are still among the ten.
    const same = Array.from({ length: 12 }, (_, day) => towards(`${day + 1}.00`, 'DEMO CAFE', `${10 + day}-12-26`))
    expect(place([...same, shops[1], shops[2]])).toContain('towards <MERCHANT>.')

    // Ten texts of other wordings first (each differs from the others in two places): the two shops after them are
    // not compared.
    const words = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel', 'india', 'juliet']
    const wordings = words.map((word, at) =>
      towards(`${at + 1}.00`, 'DEMO CAFE')
        .replace('debited', `${word} debited`)
        .replace('Avl', `${word} Avl`)
    )
    const eleven = [...wordings, shops[1], shops[2]]
    expect(place(shops.slice(1))).toContain('towards <MERCHANT>.')
    expect(place(eleven)).toBeNull()
  })
})
