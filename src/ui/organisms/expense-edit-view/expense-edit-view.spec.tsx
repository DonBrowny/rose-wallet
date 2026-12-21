import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { OTHER_LOOK } from '@/utils/category/category-look'
import * as stories from './expense-edit-view.stories'

const { Playground, FromSms, FromStatement, Typed, TypedWithoutName, NoAmount, Recategorise } = composeStories(stories)

describe('ExpenseEditView', () => {
  it('fills Merchant, Category and Amount', async () => {
    await render(<FromSms />)

    expect(screen.getByTestId('edit-merchant').props.value).toBe('SUNRISE DAIRY')
    expect(screen.getByRole('button', { name: 'Category, Other' })).toBeTruthy()
    expect(screen.getByTestId('edit-amount').props.value).toBe('560')
    expect(screen.getByTestId('edit-amount').props.keyboardType).toBe('decimal-pad')
  })

  it('shows the SMS with its sender and time, and that it does not change', async () => {
    await render(<FromSms />)

    expect(screen.getByText('From this SMS')).toBeTruthy()
    expect(screen.getByText('AD-ICICIT-S')).toBeTruthy()
    expect(screen.getByText('14 Dec · 9:21 AM')).toBeTruthy()
    expect(screen.getByText('The message stays as it arrived; only this expense changes.')).toBeTruthy()
  })

  it('shows the statement line for a statement expense', async () => {
    await render(<FromStatement />)

    expect(screen.getByText('From this statement')).toBeTruthy()
    expect(screen.getByText('HDFC savings')).toBeTruthy()
    expect(screen.getByText('18 Aug')).toBeTruthy()
    expect(screen.getByText('UPI/DR/418211/BLUE TOKAI/HDFC/bluetokai@okhdfc')).toBeTruthy()
  })

  it('calls the statement "Bank statement" when its template is not known', async () => {
    await render(<FromStatement expense={{ ...FromStatement.args.expense!, statementName: undefined }} />)

    expect(screen.getByText('Bank statement')).toBeTruthy()
  })

  it('has no message for a typed expense', async () => {
    await render(<Typed />)

    expect(screen.queryByTestId('edit-message')).toBeNull()
  })

  it('asks what a typed expense was, as New expense does, in place of the merchant', async () => {
    await render(<TypedWithoutName />)

    expect(screen.queryByText('Merchant')).toBeNull()
    expect(screen.getByLabelText('What was it?').props).toMatchObject({
      value: '',
      placeholder: 'Optional, e.g. Auto to office',
      autoCapitalize: 'sentences',
      maxLength: 40,
    })
  })

  it('does not cut a typed expense whose merchant has a longer name', async () => {
    const merchant = 'Sri Lakshmi Venkateswara Provision Stores and General Merchants'
    const expense = { ...Typed.args.expense!, merchantName: merchant }
    const { rerender } = await render(
      <Typed
        expense={expense}
        merchant={merchant}
      />
    )
    expect(screen.getByLabelText('What was it?').props).toMatchObject({ value: merchant, maxLength: merchant.length })

    // A deleted letter can be typed again.
    await rerender(
      <Typed
        expense={expense}
        merchant={merchant.slice(0, -1)}
      />
    )
    expect(screen.getByLabelText('What was it?').props.maxLength).toBe(merchant.length)
  })

  it.each([
    ['an SMS', FromSms],
    ['a statement', FromStatement],
  ])('keeps "Merchant" for %s', async (_, Story) => {
    await render(<Story />)

    expect(screen.getByLabelText('Merchant')).toBeTruthy()
    expect(screen.queryByText('What was it?')).toBeNull()
  })

  it('names a typed expense with no name by the category it will be saved with in the Recategorise sheet', async () => {
    await render(
      <TypedWithoutName
        category={{ id: 4, name: 'Bills', look: OTHER_LOOK }}
        recategorise={Recategorise.args.recategorise!}
      />,
      { wrapper: GestureHandlerRootView }
    )

    expect(screen.getByText('Recategorise · Bills')).toBeTruthy()
  })

  it('has Save and no Delete', async () => {
    await render(<FromSms />)

    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Delete/ })).toBeNull()
  })

  it('passes typing and taps on', async () => {
    const onChangeMerchant = jest.fn()
    const onPressCategory = jest.fn()
    const onChangeAmount = jest.fn()
    const onSave = jest.fn()
    const onBack = jest.fn()
    await render(
      <FromSms
        onChangeMerchant={onChangeMerchant}
        onPressCategory={onPressCategory}
        onChangeAmount={onChangeAmount}
        onSave={onSave}
        onBack={onBack}
      />
    )

    await fireEvent.changeText(screen.getByTestId('edit-merchant'), 'Sunrise Dairy')
    await fireEvent.press(screen.getByTestId('edit-category'))
    await fireEvent.changeText(screen.getByTestId('edit-amount'), '600')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))

    expect(onChangeMerchant).toHaveBeenCalledWith('Sunrise Dairy')
    expect(onPressCategory).toHaveBeenCalledTimes(1)
    expect(onChangeAmount).toHaveBeenCalledWith('600')
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('opens the Recategorise sheet over Edit for the merchant being edited, with the category chosen', async () => {
    await render(<Recategorise category={{ id: 4, name: 'Bills', look: OTHER_LOOK }} />, {
      wrapper: GestureHandlerRootView,
    })

    expect(screen.getByText('Recategorise · SUNRISE DAIRY')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Bills' }).props.accessibilityState).toEqual({ checked: true })
  })

  it('does not save while Save is off', async () => {
    const onSave = jest.fn()
    await render(<NoAmount onSave={onSave} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))

    expect(onSave).not.toHaveBeenCalled()
  })

  it.each([
    ['Playground', Playground],
    ['FromSms', FromSms],
    ['FromStatement', FromStatement],
    ['Typed', Typed],
    ['TypedWithoutName', TypedWithoutName],
    ['NoAmount', NoAmount],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
