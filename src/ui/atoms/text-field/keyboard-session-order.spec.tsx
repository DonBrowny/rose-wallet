import { androidKeyboard, sessionEnd } from '@/test-utils/android-keyboard'
import { act, render, screen } from '@testing-library/react-native'
import { KeyboardSessionEnd, LONGEST_KEYBOARD_CLOSE } from './keyboard-session'
import { TextField } from './text-field'

// When a field that has the focus is removed, the keyboard closes, whatever comes first on the phone: the blur that
// React Native sends for the field, or the frame without it (#240).

function Form({ fields }: { fields: string[] }) {
  return (
    <>
      {fields.map((testID) => (
        <TextField
          key={testID}
          testID={testID}
        />
      ))}
      <KeyboardSessionEnd />
    </>
  )
}

const pass = (ms: number) => act(() => jest.advanceTimersByTime(ms))

// Microtasks stay real: they belong to the task that queued them.
beforeEach(() => jest.useFakeTimers({ doNotFake: ['queueMicrotask'] }))

afterEach(async () => {
  await act(() => jest.runOnlyPendingTimers())
  jest.useRealTimers()
})

async function removeFocusedField({ isRising = false } = {}) {
  await render(<Form fields={['amount', 'merchant']} />)
  const before = sessionEnd()
  const keyboard = androidKeyboard()
  await keyboard.focus('amount', { isRising })
  await screen.rerender(<Form fields={['merchant']} />)
  return { keyboard, before }
}

describe.each([
  ['is up', { isRising: false }],
  ['is still on its way up', { isRising: true }],
])('a field is removed while the keyboard %s', (_, options) => {
  it('closes it when the blur arrives first', async () => {
    const { keyboard, before } = await removeFocusedField(options)

    await keyboard.blurArrives()
    await keyboard.draw()
    await pass(0)

    expect(keyboard.isOpen()).toBe(false)
    expect(sessionEnd()).not.toBe(before)
  })

  it('closes it when the field is gone before the blur arrives', async () => {
    const { keyboard, before } = await removeFocusedField(options)

    await keyboard.draw()
    await keyboard.blurArrives()
    await pass(0)

    expect(keyboard.isOpen()).toBe(false)
    expect(sessionEnd()).not.toBe(before)
  })
})

describe('the view that ends the session', () => {
  it('waits until the keyboard has closed', async () => {
    const { keyboard, before } = await removeFocusedField()

    await pass(LONGEST_KEYBOARD_CLOSE - 1)
    expect(sessionEnd()).toBe(before)

    await keyboard.draw()
    expect(sessionEnd()).not.toBe(before)
  })

  it('comes once for one field', async () => {
    const { keyboard } = await removeFocusedField()
    await keyboard.draw()
    const ended = sessionEnd()

    await pass(LONGEST_KEYBOARD_CLOSE)

    expect(sessionEnd()).toBe(ended)
  })

  it('comes in the end when Android never says that the keyboard has closed', async () => {
    const { before } = await removeFocusedField()

    await pass(LONGEST_KEYBOARD_CLOSE)

    expect(sessionEnd()).not.toBe(before)
  })

  it('leaves the focus to a field that is tapped while the keyboard closes', async () => {
    const { keyboard, before } = await removeFocusedField()

    await keyboard.focus('merchant')
    await pass(LONGEST_KEYBOARD_CLOSE)

    expect(keyboard.isOpen()).toBe(true)
    expect(sessionEnd()).toBe(before)
  })
})
