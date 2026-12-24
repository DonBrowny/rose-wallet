import { resetApp } from './reset-app-service'
import { resetDatabase } from '@/services/database/db'
import { removeExports } from '@/services/export/export-expenses-csv'
import { storage } from '@/utils/mmkv/storage'
import { Appearance } from 'react-native'

jest.mock('@/services/database/db', () => ({
  resetDatabase: jest.fn(),
}))

jest.mock('@/services/export/export-expenses-csv', () => ({ removeExports: jest.fn() }))

jest.mock('@/utils/mmkv/storage', () => ({
  storage: {
    clearAll: jest.fn(),
  },
}))

describe('resetApp', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('calls resetDatabase to clear all tables', () => {
    resetApp()

    expect(resetDatabase).toHaveBeenCalledTimes(1)
  })

  it('calls storage.clearAll to clear MMKV storage', () => {
    resetApp()

    expect(storage.clearAll).toHaveBeenCalledTimes(1)
  })

  it('deletes the CSV files exported before, first, so a failure there deletes nothing', () => {
    jest.mocked(removeExports).mockImplementationOnce(() => {
      throw new Error('disk')
    })

    expect(() => resetApp()).toThrow('disk')
    expect(resetDatabase).not.toHaveBeenCalled()
    expect(storage.clearAll).not.toHaveBeenCalled()
  })

  it('resets database before clearing storage', () => {
    const callOrder: string[] = []

    ;(resetDatabase as jest.Mock).mockImplementation(() => {
      callOrder.push('resetDatabase')
    })
    ;(storage.clearAll as jest.Mock).mockImplementation(() => {
      callOrder.push('clearAll')
    })

    resetApp()

    expect(callOrder).toEqual(['resetDatabase', 'clearAll'])
  })

  // The only way back once a theme is chosen (the user's decision, 24 Dec 2026). The app then starts again in the same
  // process, where Android still has the mode that the chosen theme forced, and would give it as the phone's.
  it('goes back to following the phone: no theme is saved, and no mode is forced on Android any more', () => {
    const { storage: phoneStorage } = jest.requireActual<typeof import('@/utils/mmkv/storage')>('@/utils/mmkv/storage')
    jest.mocked(storage.clearAll).mockImplementation(() => phoneStorage.clearAll())
    phoneStorage.set('app.theme', 'extraDark')
    const setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {})

    resetApp()

    expect(phoneStorage.contains('app.theme')).toBe(false)
    expect(setColorScheme.mock.calls).toEqual([['unspecified']])
  })

  it('keeps the theme when the reset fails', () => {
    const setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {})
    setColorScheme.mockClear()
    jest.mocked(resetDatabase).mockImplementationOnce(() => {
      throw new Error('locked')
    })

    expect(() => resetApp()).toThrow('locked')
    expect(setColorScheme).not.toHaveBeenCalled()
  })
})
