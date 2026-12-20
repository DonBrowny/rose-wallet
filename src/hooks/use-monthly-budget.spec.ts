import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { act, renderHook } from '@testing-library/react-native'
import { useMonthlyBudget } from './use-monthly-budget'

beforeEach(() => storage.remove(MMKV_KEYS.BUDGET.MONTHLY_BUDGET))

describe('useMonthlyBudget', () => {
  it('has no budget until one is saved', async () => {
    const { result } = await renderHook(() => useMonthlyBudget())
    expect(result.current.monthlyBudget).toBeUndefined()
  })

  it('keeps the budget an earlier version saved', async () => {
    storage.set(MMKV_KEYS.BUDGET.MONTHLY_BUDGET, 72500)
    const { result } = await renderHook(() => useMonthlyBudget())
    expect(result.current.monthlyBudget).toBe(72500)
  })

  it('saves a new budget and shows it to every reader', async () => {
    const reader = await renderHook(() => useMonthlyBudget())
    const writer = await renderHook(() => useMonthlyBudget())

    await act(() => writer.result.current.setMonthlyBudget(60000))

    expect(reader.result.current.monthlyBudget).toBe(60000)
    expect(storage.getNumber(MMKV_KEYS.BUDGET.MONTHLY_BUDGET)).toBe(60000)
  })

  it('ignores a budget of 0 or less', async () => {
    const { result } = await renderHook(() => useMonthlyBudget())
    await act(() => result.current.setMonthlyBudget(0))
    expect(result.current.monthlyBudget).toBeUndefined()
  })
})
