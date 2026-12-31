import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { findPersonalData } from './personal-data'

const ROOT = join(__dirname, '..', '..')

/** The test messages: the public ones, Rose's own corpus, and those a Maestro flow sends to the emulator. */
const FILES = [
  'tools/sms-corpus/public-messages.json',
  'src/services/sms-parsing/sms-extraction-corpus.spec.ts',
  ...readdirSync(join(ROOT, '.maestro/sms')).map((name) => `.maestro/sms/${name}`),
]

describe('findPersonalData', () => {
  it.each([
    ['a mobile number', 'Not you? SMS BLOCK to 9876543210 - Bank', ['9876543210']],
    ['one with +91', 'Call +919876543210 to report', ['+919876543210']],
    ['one with +91 and a space', 'Call +91 98765 43210', ['+91 98765 43210']],
    ['one with 0', 'Call 09876543210', ['09876543210']],
    ['one with 91', 'SMS BLOCKUPI to 919876543210', ['919876543210']],
    ['an e-mail address', 'Statement sent to asha.rao@mailbox.in', ['asha.rao@mailbox.in']],
  ])('finds %s', (_, text, found) => {
    expect(findPersonalData(text)).toEqual(found)
  })

  it.each([
    ['a 12-digit reference', 'UPI Ref 412345678901. Bal Rs 100'],
    ['a UPI ID', 'Sent Rs.10 to asha.rao@okaxis'],
    ['a toll-free number', 'Call 18002586161 or 1800 2662 or 1800-10-888'],
    ['a short code', 'SMS BLOCK OB to 5676700'],
    ['an address at example.com', 'Write to support@example.com'],
    ['an account mask', 'A/c XXXXXXXX0000 and 000***000000'],
  ])('passes %s', (_, text) => {
    expect(findPersonalData(text)).toEqual([])
  })

  it('finds a mobile number inside a UPI ID: it is the person’s number', () => {
    expect(findPersonalData('credited from 9876543210@ybl')).toEqual(['9876543210'])
  })
})

describe('the test messages', () => {
  it.each(FILES)('%s holds no mobile number and no e-mail address', (file) => {
    expect(findPersonalData(readFileSync(join(ROOT, file), 'utf8'))).toEqual([])
  })
})
