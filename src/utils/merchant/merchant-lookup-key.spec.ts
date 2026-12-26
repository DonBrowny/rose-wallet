import { merchantKeyFromNarration } from './merchant-key-from-narration'
import { isPartialKey, merchantLookupKey } from './merchant-lookup-key'

it.each([
  ['Haldiram’s', 'haldirams'],
  ['SUNRISE  DAIRY 98765', 'sunrise dairy'],
  [' चाय वाला ', 'चाय वाला'],
  ['9876543210', '9876543210'],
  ['9876543210@YBL', '9876543210@ybl'],
  ['paytmqr281005050101@paytm', 'paytmqr281005050101@paytm'],
  ['VPA q123456789@ybl ', 'q123456789@ybl'],
  ['PAYTMQR281005050101', 'paytmqr281005050101'],
  ['Mr 9876543210', 'mr 9876543210'],
  ['A/c  XX1234', 'a/c xx1234'],
  ['Card ending XXXX1234', 'card ending xxxx1234'],
  ['चाय SHOP', 'चाय shop'],
  ['Café Mocha', 'café mocha'],
  ['Unknown Pleasures', 'unknown pleasures'],
  ['Unknown', null],
  ['UNKNOWN ', null],
  ['  ', null],
])('looks %p up by %p', (name, key) => {
  expect(merchantLookupKey(name)).toBe(key)
})

it('gives a handle the key a statement gives it', () => {
  const inStatement = merchantKeyFromNarration('UPI/DR/412345678902/9876543210/EXMP/gpay-98765432@okexample/UPI')
  expect(merchantLookupKey('GPAY-98765432@OKEXAMPLE')).toBe(inStatement)
})

it.each([
  ['SWIGGY', false],
  ['Haldiram’s', false],
  ['7-Eleven', false],
  ['9876543210@ybl', false],
  ['9876543210', false],
  ['A/c XX1234', false],
  ['Savings account 12345678', true],
  ['SWIGGY 12345', true],
  ['Cafe@Park Street', true],
])('says whether the key of %p leaves something out: %p', (name, isPartial) => {
  expect(isPartialKey(name)).toBe(isPartial)
})
