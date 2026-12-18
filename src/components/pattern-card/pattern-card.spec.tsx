import { fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { PatternCard } from './pattern-card'

describe('PatternCard', () => {
  it('renders template and approved status', async () => {
    const onReview = jest.fn()
    const onReject = jest.fn()
    const { getByText } = await render(
      <PatternCard
        template='Paid ₹100 at STORE'
        status='approved'
        onReview={onReview}
        onReject={onReject}
      />
    )
    expect(getByText('Paid ₹100 at STORE')).toBeTruthy()
    expect(getByText('Approved')).toBeTruthy()
    expect(getByText('Review Pattern')).toBeTruthy()
    expect(getByText('Reject')).toBeTruthy()
  })

  it('renders action needed status when not approved', async () => {
    const onReview = jest.fn()
    const onReject = jest.fn()
    const { getByText } = await render(
      <PatternCard
        template='Txn template'
        status='needs-review'
        onReview={onReview}
        onReject={onReject}
      />
    )
    expect(getByText('Action Needed')).toBeTruthy()
  })

  it('calls onReview when "Review Pattern" is pressed', async () => {
    const onReview = jest.fn()
    const onReject = jest.fn()
    const { getByText } = await render(
      <PatternCard
        template='Template'
        status='approved'
        onReview={onReview}
        onReject={onReject}
      />
    )
    await fireEvent.press(getByText('Review Pattern'))
    expect(onReview).toHaveBeenCalledTimes(1)
  })

  it('calls onReject when "Reject" is pressed', async () => {
    const onReview = jest.fn()
    const onReject = jest.fn()
    const { getByText } = await render(
      <PatternCard
        template='Template'
        status='needs-review'
        onReview={onReview}
        onReject={onReject}
      />
    )
    await fireEvent.press(getByText('Reject'))
    expect(onReject).toHaveBeenCalledTimes(1)
  })

  it('renders rejected status', async () => {
    const onReview = jest.fn()
    const onReject = jest.fn()
    const { getByText } = await render(
      <PatternCard
        template='Rejected template'
        status='rejected'
        onReview={onReview}
        onReject={onReject}
      />
    )
    expect(getByText('Rejected')).toBeTruthy()
    expect(getByText('Rejected template')).toBeTruthy()
  })
})
