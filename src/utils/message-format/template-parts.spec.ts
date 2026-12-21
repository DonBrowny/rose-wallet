import { templateParts } from './template-parts'

const read = (template: string) =>
  templateParts(template)
    .map(({ text, tag }) => (tag ? `[${text}]` : text))
    .join('')

describe('templateParts', () => {
  it('names the amount and the merchant, and shows what changes as "any value"', () => {
    expect(read('HDFC Bank: Rs <AMT> spent on Card XX8891 at <MERCHANT> on 17-08-26. Avl bal Rs 41,220.10')).toBe(
      'HDFC Bank: Rs [Amount] spent on Card [any value] at [Merchant] on [any value] Avl bal Rs [any value]'
    )
  })

  it('keeps the text that touches a value', () => {
    expect(read('Rs.<AMT> debited (<MERCHANT>). Bal Rs.3,750.25')).toBe(
      'Rs.[Amount] debited ([Merchant]). Bal Rs.[any value]'
    )
  })

  it('shows values that follow each other as one', () => {
    expect(read('on 05 May, 2026 at 9:12 AM to <MERCHANT>')).toBe('on [any value] at [any value] to [Merchant]')
  })

  it('tags each part with its kind', () => {
    expect(templateParts('<AMT> <MERCHANT> 12').flatMap(({ tag }) => tag ?? [])).toEqual(['amount', 'merchant', 'any'])
  })

  it('is empty for an empty template', () => {
    expect(templateParts(' ')).toEqual([])
  })
})
