import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, StyleSheet, Text } from 'react-native'
import { hideToast, showToast, TOAST_ACTION_DURATION, TOAST_DURATION, ToastHost, useToastInset } from './toast-host'

function Inset() {
  return <Text>{`inset ${useToastInset()}`}</Text>
}

async function renderHost() {
  await render(
    <>
      <ToastHost />
      <Inset />
    </>
  )
}

// The host reads the screen reader and the recommended timeout, both promises, before it starts its timer.
async function settle() {
  await act(async () => {})
}

async function show(...args: Parameters<typeof showToast>) {
  let id = 0
  await act(async () => {
    id = showToast(...args)
  })
  return id
}

async function advance(ms: number) {
  await act(() => {
    jest.advanceTimersByTime(ms)
  })
}

describe('ToastHost', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(async () => {
    await act(() => hideToast())
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('shows nothing until a toast is shown', async () => {
    await renderHost()
    await settle()

    expect(screen.queryByTestId('toast')).toBeNull()
  })

  it('hides a toast after 4 s', async () => {
    await renderHost()
    await show({ message: '5 expenses imported' })

    await advance(TOAST_DURATION - 1)
    expect(screen.getByText('5 expenses imported')).toBeTruthy()

    await advance(1)
    expect(screen.queryByText('5 expenses imported')).toBeNull()
  })

  it('keeps a toast with an action for 8 s, and hides it when the action is used', async () => {
    const onUndo = jest.fn()
    await renderHost()
    await show({ message: 'Expense deleted', action: { label: 'Undo', onPress: onUndo } })

    await advance(TOAST_DURATION)
    expect(screen.getByText('Expense deleted')).toBeTruthy()
    await advance(TOAST_ACTION_DURATION - TOAST_DURATION)
    expect(screen.queryByText('Expense deleted')).toBeNull()

    await show({ message: 'Expense deleted', action: { label: 'Undo', onPress: onUndo } })
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }))
    expect(onUndo).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Expense deleted')).toBeNull()
  })

  it('shows one toast at a time: a new one replaces the old, with its own time', async () => {
    await renderHost()
    await show({ message: 'First' })
    await advance(3000)
    await show({ message: 'Second' })

    expect(screen.queryByText('First')).toBeNull()
    await advance(3000)
    expect(screen.getByText('Second')).toBeTruthy()
    await advance(1000)
    expect(screen.queryByText('Second')).toBeNull()
  })

  it('stays while a finger is on it, and starts its time again when the finger lifts', async () => {
    await renderHost()
    await show({ message: 'Held' })
    const holder = screen.getByTestId('toast-holder')

    await fireEvent(holder, 'touchStart')
    await settle()
    await advance(TOAST_DURATION * 3)
    expect(screen.getByText('Held')).toBeTruthy()

    await fireEvent(holder, 'touchEnd')
    await settle()
    await advance(TOAST_DURATION)
    expect(screen.queryByText('Held')).toBeNull()
  })

  it('takes the longer time Android recommends for the person', async () => {
    jest.spyOn(AccessibilityInfo, 'getRecommendedTimeoutMillis').mockResolvedValue(10000)
    await renderHost()
    await show({ message: 'Slow' })

    await advance(TOAST_DURATION)
    expect(screen.getByText('Slow')).toBeTruthy()
    await advance(10000 - TOAST_DURATION)
    expect(screen.queryByText('Slow')).toBeNull()
  })

  it('with TalkBack on, keeps a toast with an action until it is dismissed', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true)
    await renderHost()
    await settle()
    await show({ message: 'Expense deleted', action: { label: 'Undo', onPress: () => {} } })

    await advance(TOAST_ACTION_DURATION * 4)
    expect(screen.getByText('Expense deleted')).toBeTruthy()

    await fireEvent(screen.getByLabelText('Expense deleted'), 'accessibilityAction', {
      nativeEvent: { actionName: 'dismiss' },
    })
    expect(screen.queryByText('Expense deleted')).toBeNull()
  })

  it('sits in a polite live region, 20 from the sides and 16 above the navigation bar or the footer', async () => {
    await renderHost()
    await show({ message: 'Placed' })
    const host = screen.getByTestId('toast-host')

    expect(host.props.accessibilityLiveRegion).toBe('polite')
    // The bottom inset is 0 in Jest.
    expect(StyleSheet.flatten(host.props.style)).toMatchObject({
      position: 'absolute',
      left: 20,
      right: 20,
      bottom: 16,
    })

    await show({ message: 'Above the footer', bottomOffset: 80 })
    expect(StyleSheet.flatten(host.props.style)).toMatchObject({ bottom: 96 })
  })

  it('tells the screen how far to move the FAB up while a toast shows', async () => {
    await renderHost()
    await show({ message: 'Measured' })
    expect(screen.getByText('inset 0')).toBeTruthy()

    await fireEvent(screen.getByTestId('toast-holder'), 'layout', { nativeEvent: { layout: { height: 46 } } })
    expect(screen.getByText('inset 62')).toBeTruthy()

    await act(() => hideToast())
    expect(screen.getByText('inset 0')).toBeTruthy()
  })

  it('hides only the toast it is asked to', async () => {
    await renderHost()
    const first = await show({ message: 'First' })
    await show({ message: 'Second' })

    await act(() => hideToast(first))
    expect(screen.getByText('Second')).toBeTruthy()
  })
})
