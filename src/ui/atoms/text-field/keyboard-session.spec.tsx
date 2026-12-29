import { sessionEnd } from '@/test-utils/android-keyboard'
import { settle } from '@/test-utils/settle'
import { ChipInput } from '@/ui/atoms/chip-input/chip-input'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { TextInput } from 'react-native'
import { KeyboardSessionEnd } from './keyboard-session'
import { TextField } from './text-field'

interface FormProps {
  first?: boolean
  second?: boolean
  secondTakesFocus?: boolean
}

function Form({ first = false, second = false, secondTakesFocus = false }: FormProps) {
  return (
    <>
      {first ? <TextField testID='first' /> : null}
      {second ? (
        <TextField
          testID='second'
          autoFocus={secondTakesFocus}
        />
      ) : null}
      <KeyboardSessionEnd />
    </>
  )
}

// The view that takes the focus, so Android's Back reaches the app again, comes a task later (keyboard-session-order.spec).
async function update(ui: React.ReactElement) {
  await screen.rerender(ui)
  await settle(1)
}

describe('KeyboardSessionEnd', () => {
  // Each test mounts its own, and it counts on from the sessions of the tests before: compare the views.
  async function renderForm(props: FormProps) {
    await render(<Form {...props} />)
    const before = sessionEnd()
    return { rerender: (next: FormProps) => update(<Form {...next} />), before }
  }

  it('does nothing when the removed field never had the focus', async () => {
    const { rerender, before } = await renderForm({ first: true })

    await rerender({})

    expect(sessionEnd()).toBe(before)
  })

  it('takes the focus when a field that had it is removed, unseen by TalkBack', async () => {
    const { rerender } = await renderForm({ first: true })
    await fireEvent(screen.getByTestId('first'), 'focus')

    await rerender({})

    expect(sessionEnd()).toHaveProp('hasTVPreferredFocus', true)
    expect(sessionEnd()).toHaveProp('importantForAccessibility', 'no-hide-descendants')
    expect(screen.queryByTestId('keyboard-session-end')).toBeNull()
  })

  it('takes the focus after a blur too: Android stays connected to a blurred field', async () => {
    const { rerender, before } = await renderForm({ first: true })
    await fireEvent(screen.getByTestId('first'), 'focus')
    await fireEvent(screen.getByTestId('first'), 'blur')
    expect(sessionEnd()).toBe(before)

    await rerender({})

    expect(sessionEnd()).not.toBe(before)
  })

  it('takes it again, as a new view, for the next field', async () => {
    const { rerender } = await renderForm({ first: true })
    await fireEvent(screen.getByTestId('first'), 'focus')
    await rerender({})
    const afterFirst = sessionEnd()

    await rerender({ second: true })
    await fireEvent(screen.getByTestId('second'), 'focus')
    await rerender({})

    expect(sessionEnd()).not.toBeNull()
    expect(sessionEnd()).not.toBe(afterFirst)
  })

  it('leaves the focus to a field that got it since', async () => {
    const { rerender, before } = await renderForm({ first: true, second: true })
    await fireEvent(screen.getByTestId('first'), 'focus')
    await fireEvent(screen.getByTestId('second'), 'focus')

    await rerender({ second: true })

    expect(sessionEnd()).toBe(before)
  })

  it('leaves the focus to a field that takes it as it replaces the removed one', async () => {
    const { rerender, before } = await renderForm({ first: true })
    await fireEvent(screen.getByTestId('first'), 'focus')

    await rerender({ second: true, secondTakesFocus: true })

    expect(sessionEnd()).toBe(before)
  })

  it('leaves the focus to an input the app focuses itself', async () => {
    const { rerender, before } = await renderForm({ first: true })
    await fireEvent(screen.getByTestId('first'), 'focus')
    jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockReturnValue({} as never)

    await rerender({})

    expect(sessionEnd()).toBe(before)
    jest.restoreAllMocks()
  })

  it('covers the chip input, and still calls the caller’s onFocus', async () => {
    const onFocus = jest.fn()
    function Inputs({ shown }: { shown: boolean }) {
      return (
        <>
          <TextField
            testID='field'
            onFocus={onFocus}
          />
          {shown ? (
            <ChipInput
              testID='chip'
              value=''
              onChangeText={jest.fn()}
              onConfirm={jest.fn()}
            />
          ) : null}
          <KeyboardSessionEnd />
        </>
      )
    }
    await render(<Inputs shown />)
    const before = sessionEnd()
    await fireEvent(screen.getByTestId('field'), 'focus')
    await fireEvent(screen.getByTestId('chip-input'), 'focus')

    await update(<Inputs shown={false} />)

    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(sessionEnd()).not.toBe(before)
  })
})
