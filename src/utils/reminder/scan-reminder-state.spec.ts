import { mayRemind, scanReminderRowState, type ScanReminderFacts } from './scan-reminder-state'

const facts = (overrides: Partial<ScanReminderFacts>): ScanReminderFacts => ({
  on: true,
  rhythm: 'after-3-days',
  notify: 'allowed',
  smsAccess: true,
  ...overrides,
})

describe('the row of Settings', () => {
  it.each<[string, Partial<ScanReminderFacts>, string]>([
    ['off', { on: false }, 'off'],
    ['off, also while Android blocks', { on: false, notify: 'blocked' }, 'off'],
    ['off, also without SMS access', { on: false, smsAccess: false }, 'off'],
    ['on after 3 days', {}, 'after-3-days'],
    ['on every day', { rhythm: 'every-day' }, 'every-day'],
    ['blocked by Android', { notify: 'blocked' }, 'blocked'],
    ['blocked when Android would ask again', { notify: 'ask' }, 'blocked'],
    ['waiting for SMS access', { smsAccess: false }, 'paused'],
    ['waiting for SMS access, before Android blocking', { smsAccess: false, notify: 'blocked' }, 'paused'],
    ['on, while Android is not asked yet', { notify: undefined }, 'after-3-days'],
    ['on, while SMS access is not known yet', { smsAccess: undefined }, 'after-3-days'],
  ])('%s', (_, overrides, state) => {
    expect(scanReminderRowState(facts(overrides))).toBe(state)
  })
})

describe('whether reminders are sent', () => {
  it('only while on, allowed and with SMS access', () => {
    expect(mayRemind(facts({}))).toBe(true)
    expect(mayRemind(facts({ on: false }))).toBe(false)
    expect(mayRemind(facts({ notify: 'blocked' }))).toBe(false)
    expect(mayRemind(facts({ notify: 'ask' }))).toBe(false)
    expect(mayRemind(facts({ smsAccess: false }))).toBe(false)
    expect(mayRemind(facts({ notify: undefined }))).toBe(false)
    expect(mayRemind(facts({ smsAccess: undefined }))).toBe(false)
  })
})
