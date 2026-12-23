import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { DuplicateCard, type DuplicateSide } from './duplicate-card'
import * as stories from './duplicate-card.stories'

const { Playground, States } = composeStories(stories)

const STATEMENT: DuplicateSide = {
  merchant: 'Riverside',
  amount: 450.5,
  occurredAt: new Date(2026, 11, 6),
  source: 'statement',
}
const EXISTING: DuplicateSide = { merchant: 'Café', amount: 450.5, occurredAt: new Date(2026, 11, 5), source: 'sms' }

async function renderCard(different: boolean, onChange = jest.fn()) {
  await render(
    <DuplicateCard
      testID='pair'
      statement={STATEMENT}
      existing={EXISTING}
      different={different}
      onChange={onChange}
    />
  )
  return onChange
}

describe('DuplicateCard', () => {
  it('reads each side as one item, and marks where the one in Rose came from', async () => {
    await renderCard(false)

    expect(screen.getByLabelText('Statement: Riverside, ₹450.50, 6 Dec 2026')).toBeTruthy()
    expect(screen.getByLabelText('In Rose: Café, ₹450.50, 5 Dec 2026, Read from SMS')).toBeTruthy()
    expect(screen.getByText('Read from SMS', { includeHiddenElements: true })).toBeTruthy()
  })

  it('names each side in the quiet colour of a label (35)', async () => {
    await renderCard(false)

    for (const label of ['Statement', 'In Rose']) {
      const { style } = screen.getByText(label, { includeHiddenElements: true }).props
      expect(StyleSheet.flatten(style).color).toBe(light.colors.textSubtle)
    }
  })

  it('keeps each amount on one line, shrinking it on a narrow phone', async () => {
    await renderCard(false)

    for (const amount of screen.getAllByText('₹450.50', { includeHiddenElements: true })) {
      expect(amount.props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true })
    }
  })

  it('chooses Same transaction by default, and reports the choice tapped', async () => {
    const onChange = await renderCard(false)

    expect(screen.getByRole('radio', { name: 'Same transaction' }).props.accessibilityState).toEqual({ checked: true })
    await fireEvent.press(screen.getByRole('radio', { name: 'Different' }))
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it('edges the card in brandEdge when marked different', async () => {
    await renderCard(true)

    expect(screen.getByRole('radio', { name: 'Different' }).props.accessibilityState).toEqual({ checked: true })
    expect(StyleSheet.flatten(screen.getByTestId('pair').props.style).borderColor).toBe(light.colors.brandEdge)
    expect(StyleSheet.flatten(screen.getByTestId('pair-different').props.style)).toMatchObject({
      backgroundColor: light.colors.surfaceSelected,
      height: 44,
    })
  })

  it('switches in the Playground story', async () => {
    await render(<Playground />)
    await fireEvent.press(screen.getByRole('radio', { name: 'Different' }))
    expect(screen.getByRole('radio', { name: 'Different' }).props.accessibilityState).toEqual({ checked: true })
  })

  it('renders the States story', async () => {
    await render(<States />)
    expect(screen.getAllByText('No merchant', { includeHiddenElements: true })).toHaveLength(2)
  })
})
