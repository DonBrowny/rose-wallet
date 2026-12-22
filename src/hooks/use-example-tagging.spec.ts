import { act, renderHook } from '@testing-library/react-native'
import { useExampleTagging } from './use-example-tagging'

const EXAMPLES = [
  { body: 'Rs.480.00 paid to BLUE TOKAI. Ref 55210934' },
  { body: 'Rs.75.50 paid to CHAAYOS. Ref 55211002', amount: 75.5, merchant: 'CHAAYOS' },
]

async function renderTagging() {
  return (await renderHook(() => useExampleTagging(EXAMPLES))).result
}

describe('useExampleTagging', () => {
  it('starts each example with what the app read', async () => {
    const result = await renderTagging()
    expect(result.current).toMatchObject({ index: 0, tags: { amount: undefined }, active: 'amount' })

    await act(() => result.current.next())
    expect(result.current).toMatchObject({ index: 1, tags: { amount: 0, merchant: { from: 3, to: 3 } } })
    expect(result.current.active).toBeUndefined()
  })

  it('moves from the amount to the merchant, which stays active for its next word', async () => {
    const result = await renderTagging()

    await act(() => result.current.tap(0))
    expect(result.current.active).toBe('merchant')
    await act(() => result.current.tap(3))
    await act(() => result.current.tap(4))
    expect(result.current.active).toBe('merchant')
    expect(result.current.values()[0]).toEqual({ amount: 480, merchant: 'BLUE TOKAI' })
  })

  it('ignores a tap on a word the active field cannot take', async () => {
    const result = await renderTagging()

    await act(() => result.current.tap(1))
    expect(result.current.tags).toEqual({ amount: undefined })
  })

  it('tags a picked row again, and keeps each example’s tags when moving between them', async () => {
    const result = await renderTagging()
    await act(() => result.current.next())
    await act(() => result.current.pick('amount'))
    expect(result.current.active).toBe('amount')
    await act(() => result.current.tap(5))
    expect(result.current.values()[1]).toEqual({ amount: 55211002, merchant: 'CHAAYOS' })
    expect(result.current.active).toBeUndefined()

    await act(() => result.current.back())
    await act(() => result.current.back())
    expect(result.current.index).toBe(0)
    await act(() => result.current.next())
    await act(() => result.current.next())
    expect(result.current.index).toBe(1)
    expect(result.current.tags.amount).toBe(5)
  })
})
