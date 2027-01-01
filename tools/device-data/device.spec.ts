import { execFileSync, spawnSync } from 'child_process'
import { emulatorShell, fillIn, sendSms } from './device'

jest.mock('child_process', () => ({ execFileSync: jest.fn(), spawnSync: jest.fn() }))

describe('sendSms', () => {
  it('refuses a real phone, before it asks adb for anything', async () => {
    const sms = { sender: 'AD-ROSEBK-S', body: 'Rs.1 paid to DEMO SHOP' }

    await expect(sendSms('R58N1234', [sms])).rejects.toThrow('Only an emulator can be sent messages, not R58N1234.')

    expect(execFileSync).not.toHaveBeenCalled()
    expect(spawnSync).not.toHaveBeenCalled()
  })
})

describe('fillIn', () => {
  const NOW = new Date(2026, 11, 27, 9, 30).getTime()
  const filled = (now: number) => fillIn('A/C *<ACCOUNT> to <RUN>THALI', now)

  it('gives an account and a name of their own to each run, and leaves the rest', () => {
    expect(filled(NOW)).toMatch(/^A\/C \*\d{4} to [A-Z]{4}THALI$/)
    expect(filled(NOW + 30_000)).toBe(filled(NOW))
    const names = Array.from({ length: 1000 }, (_, minute) => filled(NOW + minute * 60_000))
    expect(new Set(names).size).toBe(1000)
    expect(fillIn('A/C *1111 to DEMO', NOW)).toBe('A/C *1111 to DEMO')
  })

  it('fills each place a placeholder stands with the same value', () => {
    const [, account, reference] = /^XX(\d{4}) UPI:6000(\d{4})$/.exec(fillIn('XX<ACCOUNT> UPI:6000<ACCOUNT>', NOW))!
    expect(reference).toBe(account)
  })
})

describe('emulatorShell', () => {
  it('refuses a real phone: its settings are its owner’s', () => {
    expect(() => emulatorShell('R58N1234')).toThrow("Only an emulator's settings are changed, not R58N1234.")
    expect(execFileSync).not.toHaveBeenCalled()
  })
})
