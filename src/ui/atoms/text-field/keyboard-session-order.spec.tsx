import { androidKeyboard, sessionEnd } from '@/test-utils/android-keyboard'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { dispatchCommand } from 'react-native-reanimated'
import { blurNow } from './blur-now'
import { KeyboardSessionEnd } from './keyboard-session'
import { TextField } from './text-field'

jest.mock('./blur-now')
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated'),
  dispatchCommand: jest.fn(),
}))

// When a field that has the focus is removed, the keyboard closes, whatever comes first on the phone: the blur that
// React Native sends for the field, or the screen without it (#240).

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

beforeEach(() => jest.mocked(blurNow).mockReset())
afterEach(() => jest.restoreAllMocks())

describe.each([
  ['the only field', []],
  ['one of two fields', ['merchant']],
])('%s is removed while it has the focus', (_, others) => {
  async function removeField() {
    await render(<Form fields={['amount', ...others]} />)
    const before = sessionEnd()
    const keyboard = androidKeyboard()
    await keyboard.focus('amount')
    await screen.rerender(<Form fields={others} />)
    return { keyboard, before }
  }

  it('closes the keyboard when the blur of React Native arrives first', async () => {
    const { keyboard, before } = await removeField()

    await keyboard.blurArrives()
    await keyboard.draw()

    expect(keyboard.isOpen()).toBe(false)
    expect(sessionEnd()).not.toBe(before)
  })

  it('closes the keyboard when the field is gone before that blur arrives', async () => {
    const { keyboard, before } = await removeField()

    await keyboard.draw()
    await keyboard.blurArrives()

    expect(keyboard.isOpen()).toBe(false)
    expect(sessionEnd()).not.toBe(before)
  })
})

describe('a removed field that does not have the focus', () => {
  it('leaves the keyboard to the field that has it', async () => {
    await render(<Form fields={['amount', 'merchant']} />)
    const keyboard = androidKeyboard()
    await keyboard.focus('amount')
    await keyboard.focus('merchant')

    await screen.rerender(<Form fields={['merchant']} />)
    await keyboard.draw()

    expect(blurNow).not.toHaveBeenCalled()
    expect(keyboard.isOpen()).toBe(true)
  })

  it('sends no blur after its own', async () => {
    await render(<Form fields={['amount']} />)
    await fireEvent(screen.getByTestId('amount'), 'focus')
    await fireEvent(screen.getByTestId('amount'), 'blur')

    await screen.rerender(<Form fields={[]} />)

    expect(blurNow).not.toHaveBeenCalled()
  })
})

it('blurNow sends the blur before it returns', () => {
  const { blurNow: send } = jest.requireActual<typeof import('./blur-now')>('./blur-now')
  const ref = jest.fn() as never

  send(ref)

  expect(dispatchCommand).toHaveBeenCalledWith(ref, 'blur')
})
