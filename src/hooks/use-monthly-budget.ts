import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { useMMKVNumber } from 'react-native-mmkv'

/**
 * The monthly budget, shared by every screen and sheet that calls this: a change shows in all of them at once.
 * Undefined until the user sets one.
 */
export function useMonthlyBudget() {
  const [monthlyBudget, setBudget] = useMMKVNumber(MMKV_KEYS.BUDGET.MONTHLY_BUDGET, storage)

  function setMonthlyBudget(value: number) {
    if (value > 0) setBudget(value)
  }

  return { monthlyBudget, setMonthlyBudget }
}
