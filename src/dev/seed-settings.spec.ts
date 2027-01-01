import { MMKV_KEYS } from '@/types/mmkv-keys'
import { applySettingWrites, SEED_SETTINGS_LOG, seedSettingsLogLine, seedSettingsWrites } from './seed-settings'

describe('seedSettingsWrites', () => {
  it('writes the settings the link gives', () => {
    expect(seedSettingsWrites({ onboarding: '1', gettingStarted: 'true', budget: '60000', theme: 'light' })).toEqual([
      { key: MMKV_KEYS.APP.ONBOARDING_COMPLETED, value: true },
      { key: MMKV_KEYS.APP.GETTING_STARTED_SEEN, value: true },
      { key: MMKV_KEYS.BUDGET.MONTHLY_BUDGET, value: 60000 },
      { key: MMKV_KEYS.APP.THEME, value: 'light' },
    ])
  })

  it('starts a first tour with gettingStarted=0, whatever an earlier run left', () => {
    expect(seedSettingsWrites({ gettingStarted: '0' })).toEqual([
      { key: MMKV_KEYS.APP.GETTING_STARTED_SEEN, value: false },
      { key: MMKV_KEYS.APP.GETTING_STARTED_SEEN_AT, remove: true },
    ])
  })

  it('forgets an earlier scan for message formats with formatsScanned=0', () => {
    expect(seedSettingsWrites({ formatsScanned: '0' })).toEqual([
      { key: MMKV_KEYS.PATTERNS.LAST_SCANNED_AT, remove: true },
    ])
    expect(() => seedSettingsWrites({ formatsScanned: '1' })).toThrow('formatsScanned must be 0')
  })

  it('forgets an unanswered share of an earlier run with shared=0', () => {
    expect(seedSettingsWrites({ shared: '0' })).toEqual([{ key: MMKV_KEYS.SHARE.UNANSWERED_AT, remove: true }])
    expect(() => seedSettingsWrites({ shared: '1' })).toThrow('shared must be 0')
  })

  it('sets the last scan some whole days back, or none, and forgets the Not nows of the scan-due banner', () => {
    const NOW = 1_800_000_000_000
    const forget = [
      { key: MMKV_KEYS.SMS.SCAN_DUE_DISMISSED_AT, remove: true },
      { key: MMKV_KEYS.SMS.SCAN_DUE_DISMISS_COUNT, remove: true },
    ]
    expect(seedSettingsWrites({ lastScan: '5' }, NOW)).toEqual([
      { key: MMKV_KEYS.SMS.LAST_READ_AT, value: NOW - 5 * 24 * 60 * 60 * 1000 },
      ...forget,
    ])
    expect(seedSettingsWrites({ lastScan: '0' }, NOW)).toEqual([
      { key: MMKV_KEYS.SMS.LAST_READ_AT, value: NOW },
      ...forget,
    ])
    expect(seedSettingsWrites({ lastScan: 'none' }, NOW)).toEqual([
      { key: MMKV_KEYS.SMS.LAST_READ_AT, remove: true },
      ...forget,
    ])
    expect(() => seedSettingsWrites({ lastScan: '-1' })).toThrow('lastScan must be whole days')
    expect(() => seedSettingsWrites({ lastScan: '2.5' })).toThrow('lastScan must be whole days')
  })

  it('forgets the Not nows of the SMS access banner with smsBanner=0', () => {
    expect(seedSettingsWrites({ smsBanner: '0' })).toEqual([
      { key: MMKV_KEYS.SMS.BANNER_DISMISSED_AT, remove: true },
      { key: MMKV_KEYS.SMS.BANNER_DISMISS_COUNT, remove: true },
    ])
    expect(() => seedSettingsWrites({ smsBanner: '1' })).toThrow('smsBanner must be 0')
  })

  it('puts Scan reminders back as they start with reminders=0', () => {
    expect(seedSettingsWrites({ reminders: '0' })).toEqual([
      { key: MMKV_KEYS.REMINDERS.ON, remove: true },
      { key: MMKV_KEYS.REMINDERS.RHYTHM, remove: true },
      { key: MMKV_KEYS.REMINDERS.TIME, remove: true },
      { key: MMKV_KEYS.REMINDERS.EVER_ON, remove: true },
      { key: MMKV_KEYS.REMINDERS.OFFERED_FOR, remove: true },
    ])
    expect(() => seedSettingsWrites({ reminders: '1' })).toThrow('reminders must be 0')
  })

  it('makes up earlier scans whose result offered reminders with remindersOffered', () => {
    expect(seedSettingsWrites({ remindersOffered: '3' })).toEqual([
      { key: MMKV_KEYS.REMINDERS.OFFERED_FOR, value: '[1,2,3]' },
    ])
    expect(() => seedSettingsWrites({ remindersOffered: 'x' })).toThrow('remindersOffered must be 0 to 9')
  })

  it('leaves out what the link leaves out, and removes the budget for "none"', () => {
    expect(seedSettingsWrites({ onboarding: '0', budget: 'none' })).toEqual([
      { key: MMKV_KEYS.APP.ONBOARDING_COMPLETED, value: false },
      { key: MMKV_KEYS.BUDGET.MONTHLY_BUDGET, remove: true },
    ])
    expect(seedSettingsWrites({})).toEqual([])
  })

  it('refuses a bad value', () => {
    expect(() => seedSettingsWrites({ onboarding: 'yes' })).toThrow('onboarding must be 1 or 0')
    expect(() => seedSettingsWrites({ budget: '-5' })).toThrow('budget must be a number above 0')
    expect(() => seedSettingsWrites({ budget: 'lots' })).toThrow('budget must be')
    expect(() => seedSettingsWrites({ theme: 'sepia' })).toThrow('theme must be one of light, dark, extraDark')
  })
})

describe('applySettingWrites', () => {
  it('sets and removes keys in the store', () => {
    const store = { set: jest.fn(), remove: jest.fn(() => true) }
    applySettingWrites(store, [
      { key: 'a', value: true },
      { key: 'b', remove: true },
    ])
    expect(store.set).toHaveBeenCalledWith('a', true)
    expect(store.remove).toHaveBeenCalledWith('b')
  })
})

describe('seedSettingsLogLine', () => {
  it('says which link it answers, when the link has a number', () => {
    const writes = seedSettingsWrites({ onboarding: '1', link: '2' })
    expect(writes).toHaveLength(1)
    expect(seedSettingsLogLine(writes, '2')).toBe(`${SEED_SETTINGS_LOG} link=2 ${JSON.stringify(writes)}`)
    expect(seedSettingsLogLine([])).toBe(`${SEED_SETTINGS_LOG} []`)
  })
})
