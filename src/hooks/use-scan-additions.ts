import { getDrizzleDb } from '@/services/database/db'
import { countReceiptsByExpense } from '@/services/database/receipts-repository'
import type { ScanLink } from '@/services/database/scan-links-repository'
import { fetchScanAdditions, fetchScanLinks } from '@/services/database/transactions-repository'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import type { Expense } from '@/types/expense'
import { RECEIPTS_ON } from '@/utils/receipt/receipts-on'
import { storage } from '@/utils/mmkv/storage'
import { useQuery } from '@tanstack/react-query'
import { useMMKVNumber } from 'react-native-mmkv'

export const SCAN_ADDITIONS_QUERY_KEY = ['scan-additions'] as const

export interface ScanAdditions {
  added: Expense[]
  linked: ScanLink[]
  /** By the expense's id. Those with none are left out. */
  receiptCounts: ReadonlyMap<number, number>
}

export const NO_ADDITIONS: ScanAdditions = { added: [], linked: [], receiptCounts: new Map() }

/**
 * What the last scan that did something without asking did, and when it started: the expenses it `added`, as they are
 * now, the messages it `linked` to payments Rose already had, and how many receipts each expense has (`receiptCounts`). With all of it deleted or taken back there is none:
 * an earlier scan never takes its place.
 */
export function useScanAdditions() {
  const [scanAt] = useMMKVNumber(MMKV_KEYS.SMS.LAST_ADDING_SCAN_AT, storage)
  const query = useQuery({
    queryKey: [...SCAN_ADDITIONS_QUERY_KEY, scanAt ?? null],
    queryFn: async (): Promise<ScanAdditions> => {
      if (scanAt === undefined) return NO_ADDITIONS
      const [added, linked] = await Promise.all([
        fetchScanAdditions(getDrizzleDb(), new Date(scanAt)),
        fetchScanLinks(getDrizzleDb(), new Date(scanAt)),
      ])
      const ids = added.map(({ id }) => id)
      const receiptCounts = RECEIPTS_ON ? await countReceiptsByExpense(getDrizzleDb(), ids) : NO_ADDITIONS.receiptCounts
      return { added, linked, receiptCounts }
    },
    staleTime: 0,
  })
  return { ...query, scanAt }
}
