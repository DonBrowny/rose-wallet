import { memoryWarning, parseTotalMemory } from './emulator-memory'

const meminfo = (kb: number) => `MemTotal:        ${kb} kB\nMemFree:          156344 kB\nMemAvailable:     310836 kB\n`

describe('memoryWarning', () => {
  it('warns about an emulator with 2 GB, and says how to start it', () => {
    const warning = memoryWarning(() => meminfo(2022068), 'emulator-5554')
    expect(warning).toContain('emulator-5554 has 1.9 GB of memory')
    expect(warning).toContain('-memory 4096')
  })

  it('says nothing with 4 GB, or when the device does not tell', () => {
    expect(memoryWarning(() => meminfo(4015000), 'emulator-5554')).toBeUndefined()
    expect(memoryWarning(() => '', 'emulator-5554')).toBeUndefined()
  })

  it('does not ask a real phone', () => {
    const shell = jest.fn()
    expect(memoryWarning(shell, 'R58N1234')).toBeUndefined()
    expect(shell).not.toHaveBeenCalled()
  })
})

it('parseTotalMemory reads the total', () => {
  expect(parseTotalMemory(meminfo(2022068))).toBe(2022068)
})
