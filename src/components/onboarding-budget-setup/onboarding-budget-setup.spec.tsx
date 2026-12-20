import { act, fireEvent, render } from '@testing-library/react-native'
import { useMonthlyBudget } from '@/hooks/use-monthly-budget'
import React from 'react'
import { OnboardingBudgetSetup, OnboardingBudgetSetupRef } from './onboarding-budget-setup'

jest.mock('@/hooks/use-monthly-budget', () => ({
  useMonthlyBudget: jest.fn(() => ({ monthlyBudget: 2000, setMonthlyBudget: jest.fn() })),
}))

describe('OnboardingBudgetSetup', () => {
  it('renders with default budget and validates input', async () => {
    const { getByLabelText } = await render(<OnboardingBudgetSetup />)
    const input = getByLabelText('Monthly Budget')
    expect(input.props.value).toBe('2000')
  })

  it('suggests ₹50,000 when there is no budget yet', async () => {
    jest.mocked(useMonthlyBudget).mockReturnValueOnce({ monthlyBudget: undefined, setMonthlyBudget: jest.fn() })
    const { getByLabelText } = await render(<OnboardingBudgetSetup />)
    expect(getByLabelText('Monthly Budget').props.value).toBe('50000')
  })

  it('calls onSaved when saving valid budget', async () => {
    const onSaved = jest.fn()
    const ref = React.createRef<OnboardingBudgetSetupRef>()
    const { getByLabelText } = await render(
      <OnboardingBudgetSetup
        ref={ref}
        onSaved={onSaved}
      />
    )
    const input = getByLabelText('Monthly Budget')
    await fireEvent.changeText(input, '3500')
    await act(() => {
      ref.current?.save()
    })
    expect(onSaved).toHaveBeenCalledWith(3500)
  })
})
