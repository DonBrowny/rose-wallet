import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { useMMKVNumber } from 'react-native-mmkv'

const DEFAULT_MONTHLY_BUDGET = 50000

/** The monthly budget, shared by every screen and sheet that calls this: a change shows in all of them at once. */
export function useMonthlyBudget() {
  const [monthlyBudget = DEFAULT_MONTHLY_BUDGET, setBudget] = useMMKVNumber(MMKV_KEYS.BUDGET.MONTHLY_BUDGET, storage)

  function setMonthlyBudget(value: number) {
    if (value > 0) setBudget(value)
  }

  return { monthlyBudget, setMonthlyBudget }
}
