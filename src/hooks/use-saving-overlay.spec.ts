import { act, renderHook } from '@testing-library/react-native'
import { OVERLAY_AFTER, OVERLAY_STAYS, useSavingOverlay } from './use-saving-overlay'

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

const pass = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms))

async function begin() {
  const { result } = await renderHook(() => useSavingOverlay())
  await act(() => result.current[1].begin())
  const ended = jest.fn()
  return {
    shown: () => result.current[0],
    show: (waitingFor?: number) => act(() => result.current[1].show(waitingFor)),
    end: () => act(async () => void result.current[1].end().then(ended)),
    ended,
  }
}

it('shows nothing for a save that is done soon, and keeps nobody waiting', async () => {
  const { shown, end, ended } = await begin()
  await pass(OVERLAY_AFTER - 1)
  await end()
  expect(ended).toHaveBeenCalled()
  await pass(10_000)
  expect(shown()).toBeNull()
})

it('comes by itself when a save takes longer, and stays long enough to be read', async () => {
  const { shown, end, ended } = await begin()
  await pass(OVERLAY_AFTER)
  expect(shown()).toEqual({ waitingFor: 0 })
  await end()
  await pass(OVERLAY_STAYS - 1)
  expect(ended).not.toHaveBeenCalled()
  expect(shown()).not.toBeNull()
  await pass(1)
  expect(ended).toHaveBeenCalled()
  expect(shown()).toBeNull()
})

it('shows at once when it is told to, once, with what is waited for', async () => {
  const { shown, show, end, ended } = await begin()
  await show(2)
  expect(shown()).toEqual({ waitingFor: 2 })
  await pass(OVERLAY_STAYS)
  await show()
  expect(shown()).toEqual({ waitingFor: 0 })
  // It has been there long enough, whatever it said.
  await end()
  expect(ended).toHaveBeenCalled()
  expect(shown()).toBeNull()
})
