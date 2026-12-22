import { resetApp } from './reset-app-service'
import { resetDatabase } from '@/services/database/db'
import { removeExports } from '@/services/export/export-expenses-csv'
import { storage } from '@/utils/mmkv/storage'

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
})
