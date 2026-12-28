export type AmountKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'delete' | 'clear'

// Up to ₹9,99,99,999.99.
const MAX_DIGITS = 8
const MAX_DECIMALS = 2

function press(amount: string, key: AmountKey): string {
  if (key === 'clear') return ''
  if (key === 'delete') return amount.slice(0, -1)
  if (key === '.') return amount.includes('.') ? amount : `${amount || '0'}.`

  const [whole, decimals] = amount.split('.')
  const hasRoom = decimals === undefined ? whole.length < MAX_DIGITS : decimals.length < MAX_DECIMALS
  return hasRoom ? amount + key : amount
}

/** The amount typed so far ("" for none, "1234.5") after one more key. A key with no room for it changes nothing. */
export function typeAmount(amount: string, key: AmountKey): string {
  const next = press(amount, key)
  return next === '0' ? '' : next
}

/** What the phone's keyboard gives ("1,245", "12.505") as the amount typed so far: only what the keypad could type. */
export function cleanTypedAmount(text: string): string {
  return Array.from(text).reduce(
    (amount, key) => (/[\d.]/.test(key) ? typeAmount(amount, key as AmountKey) : amount),
    ''
  )
}

/** A typed amount with its commas, keeping the point and zeros still being typed: "123456." is "1,23,456.". */
export function formatTypedAmount(amount: string): string {
  const [whole, ...decimals] = amount.split('.')
  return [Number(whole).toLocaleString('en-IN'), ...decimals].join('.')
}
