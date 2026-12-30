import { resetApp } from './reset-app-service'
import { resetDatabase } from '@/services/database/db'
import { removeExports } from '@/services/export/export-expenses-csv'
import { removeReceiptCopies } from '@/services/receipts/receipt-copies'
import { removeAllReceipts } from '@/services/receipts/receipt-files'
import { removeShareCopies } from '@/services/receipts/share-copy'
import { removeAllScreenshots } from '@/services/screenshots/screenshot-folders'
import { storage } from '@/utils/mmkv/storage'
import { Appearance } from 'react-native'

jest.mock('@/services/database/db', () => ({
  resetDatabase: jest.fn(),
}))

jest.mock('@/services/export/export-expenses-csv', () => ({ removeExports: jest.fn() }))

jest.mock('@/services/screenshots/screenshot-folders', () => ({ removeAllScreenshots: jest.fn() }))

jest.mock('@/services/receipts/receipt-copies', () => ({ removeReceiptCopies: jest.fn() }))

jest.mock('@/services/receipts/receipt-files', () => ({ removeAllReceipts: jest.fn() }))

jest.mock('@/services/receipts/share-copy', () => ({ removeShareCopies: jest.fn() }))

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
    ['the copies of receipts that were shared', removeShareCopies],
    ['the plain copies of receipts', removeReceiptCopies],
    ['the payment screenshots', removeAllScreenshots],
    ['the receipts', removeAllReceipts],
  ])('deletes %s first, so a failure there deletes no data', (_, remove) => {
    jest.mocked(remove).mockImplementationOnce(() => {
      throw new Error('disk')
    })

    expect(() => resetApp()).toThrow('disk')
    expect(resetDatabase).not.toHaveBeenCalled()
    expect(storage.clearAll).not.toHaveBeenCalled()
  })

  it('deletes the plain copies, what is kept, the database and the settings, in that order', () => {
    const callOrder: string[] = []

    const files = { removeExports, removeShareCopies, removeReceiptCopies, removeAllScreenshots, removeAllReceipts }
    for (const [name, remove] of Object.entries(files)) {
      jest.mocked(remove).mockImplementationOnce(() => void callOrder.push(name))
    }

    ;(resetDatabase as jest.Mock).mockImplementation(() => {
      callOrder.push('resetDatabase')
    })
    ;(storage.clearAll as jest.Mock).mockImplementation(() => {
      callOrder.push('clearAll')
    })

    resetApp()

    expect(callOrder).toEqual([...Object.keys(files), 'resetDatabase', 'clearAll'])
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
