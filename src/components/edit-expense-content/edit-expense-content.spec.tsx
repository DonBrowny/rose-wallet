import { Expense } from '@/types/expense'
import { fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { EditExpenseContent } from './edit-expense-content'

const mockExpense: Expense = {
  id: 1,
  amount: 500,
  merchantName: 'Amazon',
  categoryName: 'Shopping',
  categoryIcon: 'shopping-bag',
  categoryColorSlot: 4,
  occurredAt: new Date('2024-01-15'),
  source: 'sms',
}

const mockExpenseWithSms: Expense = {
  ...mockExpense,
  smsSender: 'HDFC-Bank',
  smsBody: 'Rs 500 debited from your account for Amazon purchase',
}

describe('EditExpenseContent', () => {
  const defaultProps = {
    expense: mockExpense,
    amount: '500',
    merchantName: 'Amazon',
    categoryName: 'Shopping',
    categoryIcon: 'shopping-bag',
    categoryColorSlot: 4,
    onAmountChange: jest.fn(),
    onMerchantChange: jest.fn(),
    onCategoryChange: jest.fn(),
    onDelete: jest.fn(),
    onSave: jest.fn(),
    isSaving: false,
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders edit form with title', async () => {
    const { getByText } = await render(<EditExpenseContent {...defaultProps} />)

    expect(getByText('Edit Expense')).toBeTruthy()
  })

  it('renders input fields with correct values', async () => {
    const { getByTestId } = await render(<EditExpenseContent {...defaultProps} />)

    expect(getByTestId('merchant-input')).toBeTruthy()
    expect(getByTestId('category-input')).toBeTruthy()
    expect(getByTestId('amount-input')).toBeTruthy()
  })

  it('calls onMerchantChange when merchant input changes', async () => {
    const { getByTestId } = await render(<EditExpenseContent {...defaultProps} />)

    await fireEvent.changeText(getByTestId('merchant-input'), 'New Merchant')

    expect(defaultProps.onMerchantChange).toHaveBeenCalledWith('New Merchant')
  })

  it('calls onCategoryChange when category input changes', async () => {
    const { getByTestId } = await render(<EditExpenseContent {...defaultProps} />)

    await fireEvent.changeText(getByTestId('category-input'), 'New Category')

    expect(defaultProps.onCategoryChange).toHaveBeenCalledWith('New Category')
  })

  it('calls onAmountChange when amount input changes', async () => {
    const { getByTestId } = await render(<EditExpenseContent {...defaultProps} />)

    await fireEvent.changeText(getByTestId('amount-input'), '1000')

    expect(defaultProps.onAmountChange).toHaveBeenCalledWith('1000')
  })

  it('calls onDelete when Delete button is pressed', async () => {
    const { getByText } = await render(<EditExpenseContent {...defaultProps} />)

    await fireEvent.press(getByText('Delete'))

    expect(defaultProps.onDelete).toHaveBeenCalledTimes(1)
  })

  it('calls onSave when Save button is pressed', async () => {
    const { getByText } = await render(<EditExpenseContent {...defaultProps} />)

    await fireEvent.press(getByText('Save'))

    expect(defaultProps.onSave).toHaveBeenCalledTimes(1)
  })

  it('renders SMS section when expense has SMS data', async () => {
    const { getByText } = await render(
      <EditExpenseContent
        {...defaultProps}
        expense={mockExpenseWithSms}
      />
    )

    expect(getByText('HDFC-Bank')).toBeTruthy()
    expect(getByText(/Rs 500 debited/)).toBeTruthy()
  })

  it('does not render SMS section when expense has no SMS data', async () => {
    const { queryByText } = await render(<EditExpenseContent {...defaultProps} />)

    expect(queryByText('HDFC-Bank')).toBeNull()
  })

  it('renders the narration for a statement row, even when an SMS is linked', async () => {
    const { getByText, queryByText } = await render(
      <EditExpenseContent
        {...defaultProps}
        expense={{ ...mockExpenseWithSms, source: 'statement', narration: 'UPI/123456789012/payee@okexmp/AMAZON' }}
      />
    )

    expect(getByText('Bank statement')).toBeTruthy()
    expect(getByText(/payee@okexmp/)).toBeTruthy()
    expect(queryByText('HDFC-Bank')).toBeNull()
  })
})
