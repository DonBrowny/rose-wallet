import { resetApp } from './reset-app-service'
import { resetDatabase } from '@/services/database/db'
import { removeExports } from '@/services/export/export-expenses-csv'
import { removeAllScreenshots } from '@/services/screenshots/screenshot-folders'
import { storage } from '@/utils/mmkv/storage'
import { Appearance } from 'react-native'

jest.mock('@/services/database/db', () => ({
  resetDatabase: jest.fn(),
}))

jest.mock('@/services/export/export-expenses-csv', () => ({ removeExports: jest.fn() }))

jest.mock('@/services/screenshots/screenshot-folders', () => ({ removeAllScreenshots: jest.fn() }))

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

  it.each([
    ['the CSV files exported before', removeExports],
    ['the payment screenshots', removeAllScreenshots],
  ])('deletes %s first, so a failure there deletes no data', (_, remove) => {
    jest.mocked(remove).mockImplementationOnce(() => {
      throw new Error('disk')
    })

    expect(() => resetApp()).toThrow('disk')
    expect(resetDatabase).not.toHaveBeenCalled()
    expect(storage.clearAll).not.toHaveBeenCalled()
  })

  it('deletes the exports, the screenshots, the database and the settings, in that order', () => {
    const callOrder: string[] = []

    jest.mocked(removeExports).mockImplementationOnce(() => void callOrder.push('removeExports'))
    jest.mocked(removeAllScreenshots).mockImplementationOnce(() => void callOrder.push('removeAllScreenshots'))

    ;(resetDatabase as jest.Mock).mockImplementation(() => {
      callOrder.push('resetDatabase')
    })
    ;(storage.clearAll as jest.Mock).mockImplementation(() => {
      callOrder.push('clearAll')
    })

    resetApp()

    expect(callOrder).toEqual(['removeExports', 'removeAllScreenshots', 'resetDatabase', 'clearAll'])
  })

  // To System, the default. The app starts again in the same process, where Android still has the mode that the chosen theme forced, and would give it as the phone's.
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
