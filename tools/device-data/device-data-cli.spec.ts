import { seedSettingsLogLine } from '@/dev/seed-settings'
import { DB_PATH, DB_SIDE_FILES, seedSettingsUrl, settingsProblem, settingsStep } from './device-data-cli'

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
    expect(seedSettingsUrl({ onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 }, 1)).toBe(
      'rosewallet://dev/seed-settings?onboarding=1&gettingStarted=1&formatsScanned=0&shared=0&lastScan=0&smsBanner=0&reminders=0&budget=60000&theme=light&link=1'
    )
  })

  it('gives the last scan in days, or none for a seed that never scanned', () => {
    const settings = { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: null }
    expect(seedSettingsUrl({ ...settings, lastScanDaysAgo: 5 }, 1)).toContain('&lastScan=5&')
    expect(seedSettingsUrl({ ...settings, lastScanDaysAgo: null }, 1)).toContain('&lastScan=none&')
  })

  it('asks to remove the budget when the seed has none', () => {
    expect(seedSettingsUrl({ onboardingCompleted: false, gettingStartedSeen: false, monthlyBudget: null }, 2)).toBe(
      'rosewallet://dev/seed-settings?onboarding=0&gettingStarted=0&formatsScanned=0&shared=0&lastScan=0&smsBanner=0&reminders=0&budget=none&theme=light&link=2'
    )
  })
})

const RUNS = '12-29 09:51:46.721 14444 14601 I ReactNativeJS: Running "main" with {"rootTag":1}'
const SHARE_RUNS = '12-29 09:51:46.721 14444 14601 I ReactNativeJS: Running "RoseShare" with {"rootTag":1}'
const answer = (link: number) =>
  `12-29 09:51:49.123 14444 14601 I ReactNativeJS: ${seedSettingsLogLine([], String(link))}`

describe('settingsStep', () => {
  const step = (lines: string[], linksSent: number, sinceLink = 0, sinceStart = 5000) =>
    settingsStep(lines.join('\n'), { linksSent, sinceStart, sinceLink })

  it('sends the link once the app runs, not while the bundle loads', () => {
    expect(step([], 0)).toBe('wait')
    expect(step([SHARE_RUNS], 0)).toBe('wait')
    expect(step([RUNS], 0)).toBe('send')
  })

  it('sends it after a while when nothing says that the app runs', () => {
    expect(step([], 0, 0, 15_000)).toBe('send')
    expect(step([], 1, 14_000)).toBe('wait')
    expect(step([], 1, 15_000)).toBe('send')
  })

  it('soon sends it again when it came before the app took links', () => {
    expect(step([RUNS], 1, 1000)).toBe('wait')
    expect(step([RUNS], 1, 2500)).toBe('send')
  })

  it('is done once the last link is answered, not an earlier one: that one would still go to Home', () => {
    expect(step([RUNS, answer(1)], 1)).toBe('done')
    expect(step([RUNS, answer(1)], 2, 3000)).toBe('wait')
    expect(step([RUNS, answer(1), answer(2)], 2)).toBe('done')
    expect(step([RUNS, answer(12)], 1)).toBe('wait')
    expect(step([RUNS, answer(1)], 2, 15_000)).toBe('send')
  })
})

describe('settingsProblem', () => {
  const problem = '12-20 09:00:01.123  4321  4400 W ReactNativeJS: [seed-settings] budget must be a number above 0'

  it('reads a problem the route logged', () => {
    expect(settingsProblem(`other\n${problem}\n`)).toBe('budget must be a number above 0')
    expect(settingsProblem(answer(1))).toBeNull()
  })
})
