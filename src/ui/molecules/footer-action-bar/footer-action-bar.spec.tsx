import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet, Text } from 'react-native'
import { FooterActionBar } from './footer-action-bar'
import * as stories from './footer-action-bar.stories'

const { Playground, Forms, Pinned } = composeStories(stories)

const { colors } = light

describe('FooterActionBar', () => {
  it('draws a lineSubtle hairline above, on bgScreen, padding 12 20 16', () => {
    render(
      <FooterActionBar
        testID='footer'
        primary={{ label: 'Next example' }}
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('footer').props.style)).toMatchObject({
      paddingTop: 12,
      paddingHorizontal: 20,
      // The bottom inset is 0 in Jest.
      paddingBottom: 16,
      borderTopWidth: 1,
      borderTopColor: colors.lineSubtle,
      backgroundColor: colors.bgScreen,
    })
  })

  it('has one or two buttons, each calling its own onPress', () => {
    const onIgnore = jest.fn()
    const onNext = jest.fn()
    render(
      <FooterActionBar
        secondary={{ label: 'Ignore format', onPress: onIgnore }}
        primary={{ label: 'Next example', onPress: onNext }}
      />
    )

    fireEvent.press(screen.getByRole('button', { name: 'Ignore format' }))
    fireEvent.press(screen.getByRole('button', { name: 'Next example' }))

    expect(onIgnore).toHaveBeenCalledTimes(1)
    expect(onNext).toHaveBeenCalledTimes(1)
  })

  it('shows content above the buttons', () => {
    render(
      <FooterActionBar primary={{ label: 'Next' }}>
        <Text>Pick a column</Text>
      </FooterActionBar>
    )

    expect(screen.getByText('Pick a column')).toBeTruthy()
    expect(screen.getAllByRole('button')).toHaveLength(1)
  })

  it('renders the stories', () => {
    render(<Playground />)
    fireEvent.press(screen.getByRole('button', { name: 'Next example' }))
    expect(screen.getByText('Next example · 1')).toBeTruthy()

    render(<Forms />)
    expect(screen.getByRole('button', { name: 'Add 5 expenses' })).toBeTruthy()

    render(<Pinned />)
    expect(screen.getByText('Transaction 16')).toBeTruthy()
  })
})
