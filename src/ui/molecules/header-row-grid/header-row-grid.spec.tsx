import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { HeaderRowGrid } from './header-row-grid'
import * as stories from './header-row-grid.stories'

const { Playground, States } = composeStories(stories)

const ROWS = [
  ['Sample Bank', '', ''],
  ['Date', 'Details', 'Amount'],
  ['02-05-2026', 'SAMPLE BAKERY', '180.00'],
]

describe('HeaderRowGrid', () => {
  it('reads each row, marks the header-like one, and reports the row tapped', async () => {
    const onSelectRow = jest.fn()
    await render(
      <HeaderRowGrid
        testID='grid'
        rows={ROWS}
        columnWidths={[100, 120, 92]}
        columnCount={3}
        candidates={[1]}
        selectedRow={null}
        onSelectRow={onSelectRow}
      />
    )

    expect(screen.getByText('Looks like a header')).toBeTruthy()
    expect(screen.getByText('3 columns')).toBeTruthy()
    const header = screen.getByRole('button', { name: 'Row 2: Date, Details, Amount' })
    expect(header.props.accessibilityHint).toBe('Looks like a header')
    expect(StyleSheet.flatten(header.props.style)).toMatchObject({ height: 44 })
    expect(screen.getByRole('button', { name: 'Row 1: Sample Bank' }).props.accessibilityHint).toBeUndefined()
    expect(StyleSheet.flatten(screen.getByTestId('grid-candidate-1').props.style)).toMatchObject({
      borderStyle: 'dashed',
      borderColor: light.colors.brandEdge,
    })

    await fireEvent.press(screen.getByTestId('grid-row-2'))
    expect(onSelectRow).toHaveBeenCalledWith(2)
  })

  it('draws the chosen row with a solid outline instead of a dashed one', async () => {
    await render(
      <HeaderRowGrid
        testID='grid'
        rows={ROWS}
        columnWidths={[100, 120, 92]}
        columnCount={3}
        candidates={[1]}
        selectedRow={1}
        onSelectRow={() => {}}
      />
    )

    expect(screen.getByTestId('grid-row-1').props.accessibilityState).toEqual({ selected: true })
    expect(screen.queryByTestId('grid-candidate-1')).toBeNull()
    expect(StyleSheet.flatten(screen.getByTestId('grid-selected').props.style)).toMatchObject({
      top: 44,
      borderWidth: 2,
      borderColor: light.colors.brand,
    })
  })

  it('renders its stories, and selects in the Playground', async () => {
    await render(<Playground />)
    await fireEvent.press(screen.getByRole('button', { name: /^Row 6: Posting Date/ }))
    expect(screen.getByRole('button', { name: /^Row 6: Posting Date/ }).props.accessibilityState).toEqual({
      selected: true,
    })
    await render(<States />)
    expect(screen.getByText('8 columns')).toBeTruthy()
  })
})
