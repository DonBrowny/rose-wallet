import type * as ReceiptsOn from './receipts-on'

let mockConfig: { extra?: Record<string, unknown> } | null
jest.mock('expo-constants', () => ({
  get expoConfig() {
    return mockConfig
  },
}))

it.each([
  [true, { extra: { receipts: true } }],
  // A store build (app.config.spec.ts), and any build that does not say.
  [false, { extra: { receipts: false } }],
  [false, { extra: {} }],
  [false, {}],
  [false, null],
])('is %s by what the build says: %j', (expected, config) => {
  mockConfig = config
  jest.isolateModules(() => {
    expect(jest.requireActual<typeof ReceiptsOn>('./receipts-on').RECEIPTS_ON).toBe(expected)
  })
})
