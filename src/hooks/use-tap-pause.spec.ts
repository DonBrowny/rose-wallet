import { act, renderHook } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { TAP_PAUSE, useTapPause } from './use-tap-pause'

const NOW = new Date(2026, 11, 27, 9).getTime()

async function renderPause(isTalkBackOn: boolean) {
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(isTalkBackOn)
  const hook = await renderHook(({ role }: { role: string }) => useTapPause(role), { initialProps: { role: 'spend' } })
  await act(async () => {})
  return { counts: () => hook.result.current(), change: (role: string) => hook.rerender({ role }) }
}

beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW))
afterEach(() => jest.restoreAllMocks())

it('counts taps from the start, and leaves out those right after the buttons changed', async () => {
  const { counts, change } = await renderPause(false)
  expect(counts()).toBe(true)
  await change('spend')
  expect(counts()).toBe(true)

  await change('offer')
  expect(counts()).toBe(false)
  jest.mocked(Date.now).mockReturnValue(NOW + TAP_PAUSE - 1)
  expect(counts()).toBe(false)
  jest.mocked(Date.now).mockReturnValue(NOW + TAP_PAUSE)
  expect(counts()).toBe(true)
})

it('counts every tap with TalkBack on: it goes to the button that was read out', async () => {
  const { counts, change } = await renderPause(true)
  await change('offer')
  expect(counts()).toBe(true)
})
