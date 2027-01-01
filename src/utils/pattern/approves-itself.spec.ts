import { SMSDataExtractor } from '@/services/sms-parsing/sms-data-extractor-service'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { approvesItself, readAdd, type AddOfFormat } from './approves-itself'

// Synthetic messages only: a card spend, and the same format read with the card's limit as its amount.
const card = (amount: string, merchant: string) =>
  `INR ${amount} spent on DEMO Bank Card XX0000 on 18-Aug-26 at ${merchant}. Avl Lmt: INR 50,000.00.`
const TEMPLATE = card('<AMT>', '<MERCHANT>')
const READS_THE_LIMIT = 'INR 1.00 spent on DEMO Bank Card XX0000 on 18-Aug-26 at <MERCHANT>. Avl Lmt: INR <AMT>.'
/** Tagged wrong: it reads the bank's name as the merchant. */
const READS_THE_BANK = 'INR <AMT> spent on <MERCHANT> Card XX0000 on 18-Aug-26 at DEMO CAFE. Avl Lmt: INR 50,000.00.'
const NO_MERCHANT_PLACE = card('<AMT>', 'DEMO CAFE')

const add = (amount: number, merchant: string | null, body = card(amount.toFixed(2), merchant ?? 'DEMO CAFE')) => ({
  body,
  amount,
  merchant: merchant === null ? null : { name: merchant, aliasKeys: [] },
})

describe('readAdd', () => {
  it('is right when the template reads the amount to the paisa and the merchant by its name', () => {
    expect(readAdd(TEMPLATE, add(480.5, 'DEMO CAFE'))).toBe('right')
    expect(readAdd(TEMPLATE, add(480.5, 'Demo  Cafe', card('480.50', 'DEMO CAFE')))).toBe('right')
  })

  it('is right by another name of the merchant', () => {
    const renamed: AddOfFormat = {
      body: card('99.00', 'DEMO CAFE HSR'),
      amount: 99,
      merchant: { name: 'Demo Cafe', aliasKeys: [merchantLookupKey('DEMO CAFE HSR')!] },
    }
    expect(readAdd(TEMPLATE, renamed)).toBe('right')
  })

  it('is wrong when the user corrected the amount or the merchant, or left the merchant out', () => {
    expect(readAdd(TEMPLATE, add(480, 'DEMO CAFE', card('480.01', 'DEMO CAFE')))).toBe('wrong')
    expect(readAdd(TEMPLATE, add(480, 'Other Shop', card('480.00', 'DEMO CAFE')))).toBe('wrong')
    expect(readAdd(TEMPLATE, add(480, null, card('480.00', 'DEMO CAFE')))).toBe('wrong')
    expect(readAdd(READS_THE_BANK, add(480, 'DEMO CAFE', card('480.00', 'DEMO CAFE')))).toBe('wrong')
  })

  it('counts no message that is no completed spend, or that the template reads no amount in', () => {
    const reversed = `${card('480.00', 'DEMO CAFE')} has been reversed`
    expect(readAdd(TEMPLATE, add(480, 'DEMO CAFE', reversed))).toBe('not counted')
    expect(readAdd(TEMPLATE, add(480, 'DEMO CAFE', 'Rs.480.00 paid to DEMO CAFE from A/c XX0000'))).toBe('not counted')
  })
})

describe('approvesItself', () => {
  const right = [add(120, 'DEMO CAFE'), add(310, 'DEMO BOOKS'), add(95, 'DEMO CAFE')]

  it('after three Adds that it read right, not two', () => {
    expect(approvesItself(TEMPLATE, right.slice(0, 2))).toBe(false)
    expect(approvesItself(TEMPLATE, right)).toBe(true)
  })

  it('never when one reads another amount or merchant than the expense has now', () => {
    expect(approvesItself(TEMPLATE, [...right, add(99, 'Corrected', card('99.00', 'DEMO CAFE'))])).toBe(false)
  })

  it('never when its template reads the card’s limit or a wrong name, once the user corrected one of the three', () => {
    const three = [120, 310, 95].map((amount) => add(amount, 'DEMO CAFE', card(amount.toFixed(2), 'DEMO CAFE')))
    // #268: a template whose amount stands on the limit reads nothing, so no Add counts.
    expect(three.map((each) => readAdd(READS_THE_LIMIT, each))).toEqual(['not counted', 'not counted', 'not counted'])
    expect(approvesItself(READS_THE_LIMIT, three)).toBe(false)
    // Two the user kept as the template read them ("DEMO Bank"), and one they corrected to the shop.
    const kept = [
      add(120, 'DEMO Bank', card('120.00', 'DEMO CAFE')),
      add(310, 'DEMO Bank', card('310.00', 'DEMO CAFE')),
    ]
    expect(approvesItself(READS_THE_BANK, [...kept, add(60, 'DEMO Bank', card('60.00', 'DEMO CAFE'))])).toBe(true)
    expect(approvesItself(READS_THE_BANK, [...kept, three[2]])).toBe(false)
  })

  it('never without a place for the merchant in its template', () => {
    expect(approvesItself(NO_MERCHANT_PLACE, [add(1, 'DEMO CAFE'), add(2, 'DEMO CAFE'), add(3, 'DEMO CAFE')])).toBe(
      false
    )
  })

  describe('against Rose’s first reading of the message, as settleFormatsByAdds() gives it', () => {
    const city = (amount: string, town: string) =>
      `INR ${amount} spent at DEMO CAFE in ${town} on 18-Aug-26. Avl Lmt: INR 50,000.00.`
    const template = city('<AMT>', '<MERCHANT>')
    const asAdded = (amount: string, town: string, kept: string) => {
      const body = city(amount, town)
      return {
        body,
        amount: Number(amount),
        merchant: { name: kept, aliasKeys: [] },
        firstMerchant: SMSDataExtractor.extract(body, 'expense').merchant ?? null,
      }
    }

    it('never approves a place that holds a city the user kept', () => {
      const kept = [
        asAdded('120.00', 'MUMBAI', 'MUMBAI'),
        asAdded('310.00', 'PUNE', 'PUNE'),
        asAdded('95.00', 'MUMBAI', 'MUMBAI'),
      ]

      expect(kept.map((each) => readAdd(template, each))).toEqual(['not counted', 'not counted', 'not counted'])
      expect(approvesItself(template, kept)).toBe(false)
    })

    it('reads a name the user corrected as wrong, whatever the first reading, so it stops the format', () => {
      const corrected = asAdded('120.00', 'MUMBAI', 'Demo Cafe')
      expect(readAdd(template, corrected)).toBe('wrong')

      const right = [120, 310, 95].map((amount) => {
        const body = card(amount.toFixed(2), 'DEMO CAFE')
        return { ...add(amount, 'DEMO CAFE', body), firstMerchant: SMSDataExtractor.extract(body, 'expense').merchant }
      })
      expect(approvesItself(TEMPLATE, right)).toBe(true)
      const wrongOne = { ...right[2], merchant: { name: 'Someone Else', aliasKeys: [] } }
      expect(approvesItself(TEMPLATE, [...right, wrongOne])).toBe(false)
      expect(readAdd(TEMPLATE, wrongOne)).toBe('wrong')
    })
  })
})
