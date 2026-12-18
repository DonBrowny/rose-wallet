import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { Scrim } from './scrim'
import * as stories from './scrim.stories'

const { Default } = composeStories(stories)

describe('Scrim', () => {
  it('fills its parent with overlay.scrim', () => {
    render(<Scrim testID='scrim' />)

    expect(StyleSheet.flatten(screen.getByTestId('scrim', { includeHiddenElements: true }).props.style)).toMatchObject({
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: light.colors.overlayScrim,
    })
  })

  it('takes touches without being a button when it does nothing', () => {
    render(<Scrim testID='scrim' />)

    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByTestId('scrim', { includeHiddenElements: true }).props.onStartShouldSetResponder()).toBe(true)
  })

  it('is a labelled button when a tap closes something', () => {
    const onPress = jest.fn()
    render(<Scrim onPress={onPress} />)

    fireEvent.press(screen.getByRole('button', { name: 'Close' }))

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('takes a label for TalkBack', () => {
    render(
      <Scrim
        onPress={jest.fn()}
        accessibilityLabel='Close the budget sheet'
      />
    )

    expect(screen.getByRole('button', { name: 'Close the budget sheet' })).toBeTruthy()
  })

  it('keeps the tap but leaves TalkBack alone when hiddenFromTalkBack is set', () => {
    const onPress = jest.fn()
    render(
      <Scrim
        testID='scrim'
        onPress={onPress}
        hiddenFromTalkBack
      />
    )

    expect(screen.queryByRole('button')).toBeNull()
    const scrim = screen.getByTestId('scrim', { includeHiddenElements: true })
    expect(scrim.props.importantForAccessibility).toBe('no-hide-descendants')
    fireEvent.press(scrim)
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('renders the story, and counts taps on the dismissable scrim', () => {
    render(<Default />)

    fireEvent.press(screen.getByRole('button', { name: 'Close' }))

    expect(screen.getByText('Tap the scrim · 1 taps')).toBeTruthy()
  })
})
