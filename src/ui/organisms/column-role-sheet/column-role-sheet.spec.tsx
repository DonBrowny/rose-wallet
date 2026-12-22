import { composeStories } from '@storybook/react'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { BackHandler } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import * as stories from './column-role-sheet.stories'

const { Playground, Open, AmountElsewhere, LongName } = composeStories(stories)

// The Android back button: the listeners from the last added, until one returns true
let backListeners: Parameters<typeof BackHandler.addEventListener>[1][] = []

beforeEach(() => {
  backListeners = []
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, listener) => {
    backListeners.push(listener)
    return { remove: () => (backListeners = backListeners.filter((other) => other !== listener)) }
  })
})

afterEach(() => jest.restoreAllMocks())

async function pressBack() {
  const event = { type: 'hardwareBackPress', timeStamp: Date.now() }
  await act(() => {
    ;[...backListeners].reverse().some((listener) => listener(event))
  })
}

async function show(story: React.ReactElement) {
  await render(story, { wrapper: GestureHandlerRootView })
}

describe('ColumnRoleSheet', () => {
  it('lists the six roles and Not used, saying which column has each', async () => {
    await show(<Open />)

    expect(screen.getByText('What is in “Cr Amount”?')).toBeTruthy()
    expect(screen.getAllByRole('radio')).toHaveLength(7)
    expect(screen.getByRole('radio', { name: 'Date, Now on Posting Date · choosing it moves it here' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Credit · money in, Money coming in' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Not used, Rose ignores this column' }).props.accessibilityState).toEqual({
      checked: true,
    })
  })

  it('says Debit and Credit replace an Amount column on another column', async () => {
    await show(<AmountElsewhere />)
    expect(screen.getByRole('radio', { name: 'Debit · money out, Money going out · replaces Amount' })).toBeTruthy()
    expect(
      screen.getByRole('radio', { name: 'Amount · in and out, Now on Amount · choosing it moves it here' })
    ).toBeTruthy()
  })

  it('reports the role chosen on Done, and nothing on close', async () => {
    const onDone = jest.fn()
    const onClose = jest.fn()
    await show(
      <Open
        onDone={onDone}
        onClose={onClose}
      />
    )

    await fireEvent.press(screen.getByTestId('role-sheet-credit'))
    expect(screen.getByTestId('role-sheet-credit').props.accessibilityState).toEqual({ checked: true })
    await fireEvent.press(screen.getByTestId('role-sheet-done'))
    expect(onDone).toHaveBeenCalledWith('credit')

    await fireEvent.press(screen.getByTestId('role-sheet-date'))
    await pressBack()
    expect(onClose).toHaveBeenCalled()
    expect(onDone).toHaveBeenCalledTimes(1)
    // The next opening starts again from the column's role
    expect(screen.getByTestId('role-sheet-none').props.accessibilityState).toEqual({ checked: true })
  })

  it('renders its other stories', async () => {
    await show(<LongName />)
    expect(screen.getByText('What is in “Transaction remarks and narration as given by the bank”?')).toBeTruthy()
    await show(<Playground />)
    await fireEvent.press(screen.getByText('Change'))
    await fireEvent.press(screen.getByRole('radio', { name: /^Reference/ }))
    await fireEvent.press(screen.getByText('Done'))
    expect(screen.getByText('Cr Amount holds: ref')).toBeTruthy()
  })
})
