import { DB_PATH, DB_SIDE_FILES, seedSettingsUrl, settingsApplied, settingsProblem } from './device-data-cli'

describe('DB_PATH', () => {
  it("is expo-sqlite's file for the app's database, with its side files", () => {
    expect(DB_PATH).toBe('files/SQLite/rose_wallet')
    expect(DB_SIDE_FILES).toEqual([
      'files/SQLite/rose_wallet-wal',
      'files/SQLite/rose_wallet-shm',
      'files/SQLite/rose_wallet-journal',
    ])
  })
})

describe('seedSettingsUrl', () => {
  it('links to the dev route with every setting', () => {
    expect(seedSettingsUrl({ onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 })).toBe(
      'rosewallet://dev/seed-settings?onboarding=1&gettingStarted=1&formatsScanned=0&shared=0&lastScan=0&smsBanner=0&reminders=0&budget=60000&theme=light'
    )
  })

  it('gives the last scan in days, or none for a seed that never scanned', () => {
    const settings = { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: null }
    expect(seedSettingsUrl({ ...settings, lastScanDaysAgo: 5 })).toContain('&lastScan=5&')
    expect(seedSettingsUrl({ ...settings, lastScanDaysAgo: null })).toContain('&lastScan=none&')
  })

  it('asks to remove the budget when the seed has none', () => {
    expect(seedSettingsUrl({ onboardingCompleted: false, gettingStartedSeen: false, monthlyBudget: null })).toBe(
      'rosewallet://dev/seed-settings?onboarding=0&gettingStarted=0&formatsScanned=0&shared=0&lastScan=0&smsBanner=0&reminders=0&budget=none&theme=light'
    )
  })
})

describe('settingsApplied and settingsProblem', () => {
  const applied =
    '12-20 09:00:01.123  4321  4400 I ReactNativeJS: [seed-settings] applied [{"key":"app.onboarding_completed"}]'
  const problem = '12-20 09:00:01.123  4321  4400 W ReactNativeJS: [seed-settings] budget must be a number above 0'

  it('sees the line the route logs once the settings are saved', () => {
    expect(settingsApplied(`other\n${applied}\n`)).toBe(true)
    expect(settingsApplied('other\n')).toBe(false)
    expect(settingsProblem(applied)).toBeNull()
  })

  it('reads a problem the route logged', () => {
    expect(settingsProblem(`other\n${problem}\n`)).toBe('budget must be a number above 0')
  })
})
