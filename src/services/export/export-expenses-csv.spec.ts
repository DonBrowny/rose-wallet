import { categories, merchants, transactions } from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import * as Sharing from 'expo-sharing'
import { exportExpensesCsv, removeExports } from './export-expenses-csv'

// The phone's cache in memory: a folder holds what was written to it. Creating a folder that is there throws, as on
// the device, even with overwrite.
const mockFolders = new Map<string, Map<string, string>>()

jest.mock('expo-file-system', () => {
  function join(parts: unknown[]): string {
    return parts.map((part) => (typeof part === 'string' ? part : (part as { uri: string }).uri)).join('/')
  }
  class Directory {
    uri: string
    constructor(...parts: unknown[]) {
      this.uri = join(parts)
    }
    get exists() {
      return mockFolders.has(this.uri)
    }
    create() {
      if (mockFolders.has(this.uri)) throw new Error('directory already exists or could not be created')
      mockFolders.set(this.uri, new Map())
    }
    delete() {
      mockFolders.delete(this.uri)
    }
  }
  class File {
    uri: string
    folder: string
    name: string
    constructor(folder: { uri: string }, name: string) {
      this.folder = folder.uri
      this.name = name
      this.uri = `${folder.uri}/${name}`
    }
    create() {
      mockFolders.get(this.folder)?.set(this.name, '')
    }
    write(text: string) {
      mockFolders.get(this.folder)?.set(this.name, text)
    }
  }
  return { Directory, File, Paths: { cache: { uri: 'file:///cache' } } }
})
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(() => Promise.resolve()) }))

const EXPORTS = 'file:///cache/exports'
const NOW = new Date(2026, 11, 21, 23, 30)

describe('exportExpensesCsv', () => {
  let dbFile: string
  let local: LocalSqliteDb

  beforeEach(async () => {
    jest.clearAllMocks()
    mockFolders.clear()
    dbFile = tempDbPath()
    local = await openLocalSqliteDb(dbFile)
    await local.db.insert(categories).values({ id: 1, name: 'Groceries' })
    await local.db.insert(merchants).values({ id: 1, name: 'Corner Dairy' })
  })

  afterEach(() => {
    local.client.close()
    removeDbFile(dbFile)
  })

  function addRow(amount: number, occurredAt: Date) {
    return local.db.insert(transactions).values({ amount, type: 'debit', categoryId: 1, merchantId: 1, occurredAt })
  }

  it('writes the CSV to the cache and opens the share sheet with it', async () => {
    await addRow(120, new Date(2026, 11, 20, 23, 59))
    await addRow(45.5, new Date(2026, 11, 21, 8, 0))

    expect(await exportExpensesCsv(local.db, NOW)).toBe(2)

    const name = 'rose-wallet-expenses-2026-12-21.csv'
    expect(mockFolders.get(EXPORTS)?.get(name)).toBe(
      '\uFEFFDate,Time,Merchant,Category,Amount,Type,Source,Bank,Account\r\n' +
        '2026-12-20,23:59,Corner Dairy,Groceries,120,Expense,SMS,,\r\n' +
        '2026-12-21,08:00,Corner Dairy,Groceries,45.5,Expense,SMS,,\r\n'
    )
    expect(Sharing.shareAsync).toHaveBeenCalledWith(`${EXPORTS}/${name}`, {
      mimeType: 'text/csv',
      UTI: 'public.comma-separated-values-text',
      dialogTitle: 'Export as CSV',
    })
  })

  it('removes the exports made before', async () => {
    mockFolders.set(EXPORTS, new Map([['rose-wallet-expenses-2026-11-02.csv', 'old']]))
    await addRow(120, new Date(2026, 11, 20))

    await exportExpensesCsv(local.db, NOW)

    expect([...(mockFolders.get(EXPORTS)?.keys() ?? [])]).toEqual(['rose-wallet-expenses-2026-12-21.csv'])
  })

  it('exports again over the file of an earlier export the same day', async () => {
    await addRow(120, new Date(2026, 11, 20))
    await exportExpensesCsv(local.db, NOW)
    await addRow(80, new Date(2026, 11, 21))

    expect(await exportExpensesCsv(local.db, NOW)).toBe(2)
    expect(mockFolders.get(EXPORTS)?.get('rose-wallet-expenses-2026-12-21.csv')).toContain(',80,')
  })

  it('writes no file and opens no share sheet when there is nothing to export', async () => {
    mockFolders.set(EXPORTS, new Map([['rose-wallet-expenses-2026-11-02.csv', 'old']]))

    expect(await exportExpensesCsv(local.db, NOW)).toBe(0)

    expect(mockFolders.has(EXPORTS)).toBe(false)
    expect(Sharing.shareAsync).not.toHaveBeenCalled()
  })

  it('fails when the share sheet cannot open', async () => {
    jest.mocked(Sharing.shareAsync).mockRejectedValueOnce(new Error('no activity'))
    await addRow(120, new Date(2026, 11, 20))

    await expect(exportExpensesCsv(local.db, NOW)).rejects.toThrow('no activity')
  })
})

describe('removeExports', () => {
  beforeEach(() => mockFolders.clear())

  it('deletes the exported files', () => {
    mockFolders.set(EXPORTS, new Map([['rose-wallet-expenses-2026-12-21.csv', 'rows']]))

    removeExports()

    expect(mockFolders.has(EXPORTS)).toBe(false)
  })

  it('does nothing when there are none', () => {
    expect(() => removeExports()).not.toThrow()
  })
})
