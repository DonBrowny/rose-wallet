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
