import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import * as stories from './merchant-view.stories'

const { Learned, NotSure, Chosen, AlwaysAsk, NoExpenses, Loading, Failed, Missing } = composeStories(stories)

async function show(story: React.ReactElement) {
  return render(story, { wrapper: GestureHandlerRootView })
}

const radio = (name: RegExp) => screen.getByRole('radio', { name })
const checked = () =>
  screen
    .getAllByTestId(/^merchant-setting-/)
    .filter((option) => option.props.accessibilityState.checked)
    .map((option) => option.props.accessibilityLabel)

describe('MerchantView', () => {
  it('shows the merchant, its expenses and its other names', async () => {
    await show(<Learned />)

    expect(screen.getByText('Swiggy')).toBeTruthy()
    expect(screen.getByText('84 expenses · ₹32,450')).toBeTruthy()
    expect(screen.getByText('Bundl Technologies')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove Swiggy Instamart' })).toBeTruthy()
  })

  it('leaves out Other names without any, and says there are no expenses', async () => {
    await show(<NoExpenses />)
    expect(screen.queryByText('Other names')).toBeNull()
    expect(screen.getByText('No expenses yet')).toBeTruthy()
  })

  it('marks the setting, with what Rose learned or the chosen category', async () => {
    const { rerender } = await show(<Learned />)
    expect(checked()).toEqual(['Automatic, Food & dining, learned from past expenses'])

    await rerender(<NotSure />)
    expect(checked()).toEqual(['Automatic, Learned from past expenses. Rose asks when it isn’t sure'])
    await rerender(<Chosen />)
    expect(checked()).toEqual(['Always the same, Groceries · tap to change'])
    await rerender(<AlwaysAsk />)
    expect(checked()).toEqual(['Always ask, For places you use for many things'])
  })

  it('saves Always ask and Automatic at once, and nothing for the one that is set', async () => {
    const onSetting = jest.fn()
    await show(<Chosen onSetting={onSetting} />)

    await fireEvent.press(radio(/^Always ask/))
    await fireEvent.press(radio(/^Automatic/))
    expect(onSetting.mock.calls).toEqual([['always-ask'], ['automatic']])

    await screen.unmount()
    await show(<Learned onSetting={onSetting.mockClear()} />)
    await fireEvent.press(radio(/^Automatic/))
    expect(onSetting).not.toHaveBeenCalled()
  })

  it('opens the categories for Always the same, and saves the one chosen there', async () => {
    const onSetting = jest.fn()
    await show(<NotSure onSetting={onSetting} />)

    await fireEvent.press(radio(/^Always the same/))
    expect(screen.getByText('New spends · Paytm')).toBeTruthy()
    expect(screen.getByText('Always file under')).toBeTruthy()
    expect(screen.queryByRole('switch')).toBeNull()
    expect(onSetting).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByRole('radio', { name: 'Shopping' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Use Shopping' }))
    expect(onSetting).toHaveBeenCalledWith({ categoryId: 5 })
  })

  it('asks before it removes a name, and says what happens', async () => {
    const onRemoveName = jest.fn()
    await show(<Learned onRemoveName={onRemoveName} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Remove Swiggy Instamart' }))
    expect(screen.getByText('Remove Swiggy Instamart?')).toBeTruthy()
    expect(
      screen.getByText('New spends with this name no longer go to Swiggy. Expenses already recorded there stay.')
    ).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))
    expect(onRemoveName).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByRole('button', { name: 'Remove Swiggy Instamart' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Remove' }))
    expect(onRemoveName).toHaveBeenCalledWith('swiggy instamart')
  })

  it('renames, and opens the list to combine', async () => {
    const onRename = jest.fn()
    const onCombine = jest.fn()
    await show(
      <Learned
        onRename={onRename}
        onCombine={onCombine}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Rename Swiggy' }))
    await fireEvent.changeText(screen.getByTestId('merchant-rename-name'), 'Food orders')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    expect(onRename).toHaveBeenCalledWith('Food orders')

    await fireEvent.press(screen.getByTestId('merchant-combine'))
    expect(onCombine).toHaveBeenCalledTimes(1)
  })

  it('has a state for loading, a failed load and a merchant that is gone, without Rename', async () => {
    const onRetry = jest.fn()
    const onBack = jest.fn()
    const { rerender } = await show(<Loading />)
    expect(screen.queryByText('Rename')).toBeNull()

    await rerender(<Failed onRetry={onRetry} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)

    await rerender(<Missing onBack={onBack} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Back to merchants' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })
})
