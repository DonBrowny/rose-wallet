import { fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { TourCard } from './tour-card'

describe('TourCard', () => {
  const defaultProps = {
    title: 'Test Tour',
    description: 'Test description',
    status: 'pending' as const,
    buttonTitle: 'Start',
    onPress: jest.fn(),
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders title and description', async () => {
    const { getByText } = await render(<TourCard {...defaultProps} />)

    expect(getByText('Test Tour')).toBeTruthy()
    expect(getByText('Test description')).toBeTruthy()
  })

  it('renders button with correct title', async () => {
    const { getByText } = await render(<TourCard {...defaultProps} />)

    expect(getByText('Start')).toBeTruthy()
  })

  it('calls onPress when button is pressed', async () => {
    const mockOnPress = jest.fn()
    const { getByText } = await render(
      <TourCard
        {...defaultProps}
        onPress={mockOnPress}
      />
    )

    await fireEvent.press(getByText('Start'))
    expect(mockOnPress).toHaveBeenCalledTimes(1)
  })

  it('renders hint when provided', async () => {
    const { getByText } = await render(
      <TourCard
        {...defaultProps}
        hint='This is a hint'
      />
    )

    expect(getByText('This is a hint')).toBeTruthy()
  })

  it('does not render hint when not provided', async () => {
    const { queryByText } = await render(<TourCard {...defaultProps} />)

    expect(queryByText('This is a hint')).toBeNull()
  })

  it('renders StatusPill with correct status', async () => {
    const { getByText } = await render(
      <TourCard
        {...defaultProps}
        status='completed'
      />
    )

    expect(getByText('Completed')).toBeTruthy()
  })

  it('renders with locked status', async () => {
    const { getByText } = await render(
      <TourCard
        {...defaultProps}
        status='locked'
        locked={true}
      />
    )

    expect(getByText('Locked')).toBeTruthy()
  })

  it('renders with different button titles based on completion', async () => {
    const { getByText, rerender } = await render(
      <TourCard
        {...defaultProps}
        status='pending'
        buttonTitle='Start tour'
      />
    )

    expect(getByText('Start tour')).toBeTruthy()

    await rerender(
      <TourCard
        {...defaultProps}
        status='completed'
        buttonTitle='View again'
      />
    )

    expect(getByText('View again')).toBeTruthy()
  })
})
