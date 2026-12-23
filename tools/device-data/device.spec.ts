import { execFileSync, spawnSync } from 'child_process'
import { emulatorShell, sendSms } from './device'

jest.mock('child_process', () => ({ execFileSync: jest.fn(), spawnSync: jest.fn() }))

describe('sendSms', () => {
  it('refuses a real phone, before it asks adb for anything', async () => {
    const sms = { sender: 'AD-ROSEBK-S', body: 'Rs.1 paid to DEMO SHOP' }

    await expect(sendSms('R58N1234', [sms])).rejects.toThrow('Only an emulator can be sent messages, not R58N1234.')

    expect(execFileSync).not.toHaveBeenCalled()
    expect(spawnSync).not.toHaveBeenCalled()
  })
})

describe('emulatorShell', () => {
  it('refuses a real phone: its settings are its owner’s', () => {
    expect(() => emulatorShell('R58N1234')).toThrow("Only an emulator's settings are changed, not R58N1234.")
    expect(execFileSync).not.toHaveBeenCalled()
  })
})
