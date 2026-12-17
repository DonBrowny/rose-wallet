import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Camera } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { Fab } from './fab'
import * as stories from './fab.stories'

const { Playground, States, OnScreen } = composeStories(stories)

// The Jest setup registers the themes; the first, light, is the active one.
const { colors, radius, elevation } = light

function fabStyle(name: string) {
  return StyleSheet.flatten(screen.getByRole('button', { name }).props.style)
}

describe('Fab', () => {
  it('is a button named by its accessibility label, and calls onPress', () => {
    const onPress = jest.fn()
    render(
      <Fab
        accessibilityLabel='Add an expense'
        onPress={onPress}
      />
    )

    fireEvent.press(screen.getByRole('button', { name: 'Add an expense' }))

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('is 60 × 60 in actionPrimaryBg, with radius.fab and elevation.fab', () => {
    render(<Fab accessibilityLabel='Add an expense' />)

    expect(fabStyle('Add an expense')).toMatchObject({
      width: 60,
      height: 60,
      borderRadius: radius.fab,
      backgroundColor: colors.actionPrimaryBg,
      borderColor: colors.actionPrimaryBg,
      boxShadow: elevation.fab.boxShadow,
    })
  })

  it('draws a Plus by default, in actionPrimaryFg', () => {
    render(
      <Fab
        testID='fab'
        accessibilityLabel='Add an expense'
      />
    )

    const icon = screen.getAllByTestId('fab-icon', { includeHiddenElements: true })[0]
    expect(icon.props.stroke).toBe(colors.actionPrimaryFg)
    expect(icon.props.width).toBe(24)
  })

  it('takes another icon', () => {
    render(
      <Fab
        testID='fab'
        icon={Camera}
        accessibilityLabel='Scan a receipt'
      />
    )

    expect(screen.getAllByTestId('fab-icon', { includeHiddenElements: true }).length).toBeGreaterThan(0)
  })

  it('fills actionPrimaryPressed when pressed', () => {
    render(
      <Fab
        accessibilityLabel='Add an expense'
        showPressed
      />
    )

    expect(fabStyle('Add an expense').backgroundColor).toBe(colors.actionPrimaryPressed)
  })

  it('counts taps in the OnScreen story', () => {
    render(<OnScreen />)

    fireEvent.press(screen.getByRole('button', { name: 'Add an expense' }))

    expect(screen.getByText('Added 1 expenses')).toBeTruthy()
  })

  it.each([
    ['Playground', Playground],
    ['States', States],
  ])('renders the %s story', (_, Story) => {
    render(<Story />)

    expect(screen.getAllByRole('button').length).toBeGreaterThan(0)
  })
})
