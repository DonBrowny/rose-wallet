import { merchantLookupKey } from './merchant-lookup-key'

it.each([
  ['Haldiram’s', 'haldirams'],
  ['SUNRISE  DAIRY 98765', 'sunrise dairy'],
  [' चाय वाला ', 'चाय वाला'],
  ['9876543210', '9876543210'],
  ['Unknown Pleasures', 'unknown pleasures'],
  ['Unknown', null],
  ['UNKNOWN ', null],
  ['  ', null],
])('looks %p up by %p', (name, key) => {
  expect(merchantLookupKey(name)).toBe(key)
})
