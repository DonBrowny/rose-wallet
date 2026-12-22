import { light } from '@/theme/light'
import { categoryLook } from '@/utils/category/category-look'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { CategoryManageRow, expenseCount } from './category-manage-row'
import * as stories from './category-manage-row.stories'

const { Playground, States } = composeStories(stories)
const { colors } = light
const PETS = categoryLook({ name: 'Pets', icon: null, colorSlot: 6 })

describe('CategoryManageRow', () => {
  it('is a button TalkBack reads with its count and Home strip place, and opens the category', async () => {
    const onPress = jest.fn()
    await render(
      <CategoryManageRow
        name='Pets'
        look={PETS}
        count={12}
        onStrip
        onPress={onPress}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Pets, 12 expenses, on the Home strip' }))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('shows the count, a Home strip badge and a chevron', async () => {
    await render(<States />)

    expect(screen.getByText('1 expense')).toBeTruthy()
    expect(screen.getByText('84 expenses')).toBeTruthy()
    expect(screen.getByText('1,23,456 expenses')).toBeTruthy()
    expect(screen.getByTestId('manage-row-strip-strip')).toBeTruthy()
    expect(screen.queryByTestId('manage-row-letter-strip')).toBeNull()
    expect(screen.getAllByTestId('manage-row-letter-chevron', { includeHiddenElements: true })[0]).toBeTruthy()
  })

  it('cannot open a row without onPress, and draws no chevron on it', async () => {
    await render(<States />)

    const other = screen.getByTestId('manage-row-other')
    expect(other.props.accessibilityRole).toBeUndefined()
    expect(other.props.accessibilityLabel).toBe('Other, 0 expenses')
    expect(screen.queryByTestId('manage-row-other-chevron', { includeHiddenElements: true })).toBeNull()
  })

  it('draws a hairline between rows and the pressed fill', async () => {
    await render(<States />)

    expect(StyleSheet.flatten(screen.getByTestId('manage-row-letter').props.style).borderTopWidth).toBe(0)
    const pressed = StyleSheet.flatten(screen.getByTestId('manage-row-pressed').props.style)
    expect(pressed).toMatchObject({
      borderTopWidth: 1,
      borderTopColor: colors.lineSubtle,
      backgroundColor: colors.statePressedBg,
    })
  })

  it('renders the playground', async () => {
    await render(<Playground />)

    expect(screen.getByText('Pets')).toBeTruthy()
  })

  it('counts in words', () => {
    expect([0, 1, 2, 1500].map(expenseCount)).toEqual(['0 expenses', '1 expense', '2 expenses', '1,500 expenses'])
  })
})
