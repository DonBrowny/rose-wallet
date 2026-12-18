import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import type { Stack } from 'expo-router'
import type { ComponentProps } from 'react'
import { StyleSheet } from 'react-native'
import { AppBar, AppBarHeader } from './app-bar'
import * as stories from './app-bar.stories'

const { Playground, SubScreen, Home, AsHeader } = composeStories(stories)

const { colors } = light

// AppBarHeader must fit an Expo Router stack's `header` option: this fails type-check if it does not.
type StackOptions = Exclude<NonNullable<ComponentProps<typeof Stack>['screenOptions']>, (...args: never[]) => unknown>
export const header: NonNullable<StackOptions['header']> = (props) => <AppBarHeader {...props} />

describe('AppBar', () => {
  describe('sub-screen', () => {
    it('has a Back button that TalkBack reads as Back, and the title as a header', () => {
      const onBack = jest.fn()
      render(
        <AppBar
          title='Settings'
          onBack={onBack}
        />
      )

      fireEvent.press(screen.getByRole('button', { name: 'Back' }))

      expect(onBack).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('header', { name: 'Settings' })).toBeTruthy()
    })

    it('sets the title in the title token, on one line', () => {
      render(<AppBar title='Settings' />)

      const title = screen.getByText('Settings')
      expect(title.props.numberOfLines).toBe(1)
      expect(StyleSheet.flatten(title.props.style)).toMatchObject({
        fontSize: typography.title.fontSize,
        color: colors.textPrimary,
      })
    })

    it('has no Back button without onBack', () => {
      render(<AppBar title='Settings' />)

      expect(screen.queryByRole('button')).toBeNull()
    })

    it('lays out as the screens draw it: padding 6 20 0, at least 48 high, Back pulled 12 into the padding', () => {
      render(
        <AppBar
          testID='bar'
          title='Settings'
          onBack={jest.fn()}
        />
      )

      expect(StyleSheet.flatten(screen.getByTestId('bar').props.style)).toMatchObject({
        paddingTop: 6,
        paddingHorizontal: 20,
        minHeight: 48,
        gap: 2,
        backgroundColor: colors.bgScreen,
      })
      expect(StyleSheet.flatten(screen.getByRole('button', { name: 'Back' }).props.style)).toMatchObject({
        marginLeft: -12,
      })
    })

    it('shows the right slot', () => {
      render(
        <AppBar
          title='Review detected spends'
          right={<AppBar title='Right slot' />}
        />
      )

      expect(screen.getByText('Right slot')).toBeTruthy()
    })
  })

  describe('home', () => {
    it('shows the month as a header, with History and Settings buttons that TalkBack reads', () => {
      const onHistory = jest.fn()
      const onSettings = jest.fn()
      render(
        <AppBar
          form='home'
          month='August 2026'
          onHistory={onHistory}
          onSettings={onSettings}
        />
      )

      fireEvent.press(screen.getByRole('button', { name: 'History' }))
      fireEvent.press(screen.getByRole('button', { name: 'Settings' }))

      expect(onHistory).toHaveBeenCalledTimes(1)
      expect(onSettings).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('header', { name: 'August 2026' })).toBeTruthy()
    })

    it('draws History and Settings in textSubtle at 19 dp', () => {
      render(
        <AppBar
          form='home'
          month='August 2026'
          onHistory={jest.fn()}
          onSettings={jest.fn()}
        />
      )

      const history = screen.getByRole('button', { name: 'History' })
      const glyphs = history.findAll(
        (node: { props: { size?: number; color?: string } }) =>
          node.props.size === 19 && node.props.color === colors.textSubtle
      )
      expect(glyphs.length).toBeGreaterThan(0)
    })
  })

  describe('AppBarHeader', () => {
    it('takes the title from the options and goes back when there is a screen to go back to', () => {
      const goBack = jest.fn()
      render(
        <AppBarHeader
          navigation={{ goBack }}
          route={{ name: 'settings' }}
          options={{ title: 'Settings' }}
          back={{ title: 'Home' }}
        />
      )

      fireEvent.press(screen.getByRole('button', { name: 'Back' }))

      expect(goBack).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('header', { name: 'Settings' })).toBeTruthy()
    })

    it('falls back to the route name, has no Back on the first screen, and fills the right slot', () => {
      render(
        <AppBarHeader
          navigation={{ goBack: jest.fn() }}
          route={{ name: 'patterns' }}
          options={{ headerRight: ({ canGoBack }) => <AppBar title={canGoBack ? 'can go back' : 'first screen'} /> }}
        />
      )

      expect(screen.getByText('patterns')).toBeTruthy()
      expect(screen.getByText('first screen')).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
    })
  })

  it('renders the stories', () => {
    render(<Playground />)
    fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByText('Last tapped: Back')).toBeTruthy()

    render(<SubScreen />)
    fireEvent.press(screen.getByRole('button', { name: 'Delete expense' }))
    expect(screen.getByText('Last tapped: Delete expense')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'List view' })).toBeTruthy()

    render(<Home />)
    fireEvent.press(screen.getByRole('button', { name: 'Settings' }))
    expect(screen.getByText('Last tapped: Settings')).toBeTruthy()

    render(<AsHeader />)
    fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByText('Last tapped: Back')).toBeTruthy()
  })
})
