import { formatAmount } from './format-amount'

it.each([
  [480, '480'],
  [111111.5, '1,11,111.50'],
])('writes %s without the rupee sign', (amount, text) => {
  expect(formatAmount(amount)).toBe(text)
})
