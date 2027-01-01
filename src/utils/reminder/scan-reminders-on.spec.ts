import type * as ScanRemindersOn from './scan-reminders-on'

let mockConfig: { extra?: Record<string, unknown> } | null
jest.mock('expo-constants', () => ({
  get expoConfig() {
    return mockConfig
  },
}))

it.each([
  [true, { extra: { scanReminders: true } }],
  // A store build (app.config.spec.ts), and any build that does not say.
  [false, { extra: { scanReminders: false } }],
  [false, { extra: {} }],
  [false, {}],
  [false, null],
])('is %s by what the build says: %j', (expected, config) => {
  mockConfig = config
  jest.isolateModules(() => {
    expect(jest.requireActual<typeof ScanRemindersOn>('./scan-reminders-on').SCAN_REMINDERS_ON).toBe(expected)
  })
})
