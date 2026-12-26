import { getDrizzleDb } from '@/services/database/db'
import { mergeMerchants, removeMerchantAlias, renameMerchant } from '@/services/database/merchant-aliases-repository'
import { setMerchantCategorySetting } from '@/services/database/merchants-repository'
import type { MerchantCategorySetting } from '@/utils/expense/sure-category'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { invalidateExpenseQueries } from './invalidate-expense-queries'
import { KNOWN_MERCHANTS_QUERY_KEY } from './use-known-merchants'
import { MERCHANTS_QUERY_KEY } from './use-merchants'
import { SMS_TRANSACTIONS_QUERY_KEY } from './use-sms-transactions'

/**
 * A change to a merchant. Every list shows its name, the spends that wait are filed by its setting and names, and what a
 * scan added is read again. Also after a failure: it may have stopped halfway. Pending until the merchants are read.
 */
function useMerchantChange<Input>(change: (input: Input) => Promise<void>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: change,
    onSettled: () => {
      invalidateExpenseQueries(queryClient)
      queryClient.invalidateQueries({ queryKey: KNOWN_MERCHANTS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: [SMS_TRANSACTIONS_QUERY_KEY] })
      return queryClient.invalidateQueries({ queryKey: MERCHANTS_QUERY_KEY })
    },
  })
}

export function useSetMerchantCategorySetting() {
  return useMerchantChange(({ id, setting }: { id: number; setting: MerchantCategorySetting }) =>
    setMerchantCategorySetting(getDrizzleDb(), id, setting)
  )
}

export function useRenameMerchant() {
  return useMerchantChange(({ id, name }: { id: number; name: string }) => renameMerchant(getDrizzleDb(), id, name))
}

export function useRemoveMerchantName() {
  return useMerchantChange(({ id, key }: { id: number; key: string }) => removeMerchantAlias(getDrizzleDb(), key, id))
}

export interface CombineMerchants {
  keptId: number
  removedId: number
  /** The kept merchant gets this name first: the user renamed it to one the other has. */
  name?: string
}

export function useCombineMerchants() {
  return useMerchantChange(async ({ keptId, removedId, name }: CombineMerchants) => {
    if (name !== undefined) await renameMerchant(getDrizzleDb(), keptId, name)
    await mergeMerchants(getDrizzleDb(), keptId, removedId)
  })
}
