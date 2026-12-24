import { getIcon } from '@/test-utils/host-queries'
import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { CircleCheck, Inbox, TriangleAlert } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { Toast } from './toast'
import { hideToast } from './toast-host'
import * as stories from './toast.stories'

const { Playground, Tones, Variants, Host, AboveFooter, LongAboveFooter } = composeStories(stories)

const { colors, radius, elevation } = light

function toastStyle() {
  return StyleSheet.flatten(screen.getByTestId('toast').props.style)
}

describe('Toast', () => {
  it('is drawn inverted, like the Coachmark: textPrimary ground, bgScreen text, elevation.dialog', async () => {
    await render(
      <Toast
        testID='toast'
        message='5 expenses imported from statement'
      />
    )

    expect(toastStyle()).toMatchObject({
      paddingVertical: 13,
      paddingHorizontal: 15,
      gap: 10,
      borderRadius: radius.md,
      backgroundColor: colors.textPrimary,
      boxShadow: elevation.dialog.boxShadow,
    })
    expect(StyleSheet.flatten(screen.getByText('5 expenses imported from statement').props.style)).toMatchObject({
      fontSize: typography.caption.fontSize,
      color: colors.bgScreen,
    })
  })

  it('picks a check for info and a triangle for warning, both in bgScreen', async () => {
    await render(
      <Toast
        testID='toast'
        message='Imported'
      />
    )
    expect(getIcon(CircleCheck, screen.getByTestId('toast')).props.stroke).toBe(colors.bgScreen)

    await render(
      <Toast
        testID='toast'
        tone='warning'
        message='Over today’s safe amount'
      />
    )
    expect(getIcon(TriangleAlert, screen.getByTestId('toast')).props.stroke).toBe(colors.bgScreen)
  })

  it('takes an icon of its own', async () => {
    await render(
      <Toast
        testID='toast'
        icon={Inbox}
        message='3 messages'
      />
    )

    expect(getIcon(Inbox, screen.getByTestId('toast'))).toBeTruthy()
  })

  it('reads the message as one element', async () => {
    await render(<Toast message='5 expenses imported from statement' />)

    expect(screen.getByLabelText('5 expenses imported from statement').props.accessible).toBe(true)
  })

  it('draws an action as a button in bgScreen, filled bgScreen with textPrimary text when pressed', async () => {
    const onUndo = jest.fn()
    await render(
      <Toast
        message='Expense deleted'
        action={{ label: 'Undo', onPress: onUndo }}
      />
    )

    const button = screen.getByRole('button', { name: 'Undo' })
    expect(StyleSheet.flatten(screen.getByText('Undo').props.style)).toMatchObject({ color: colors.bgScreen })
    expect(StyleSheet.flatten(button.props.style)).toMatchObject({ minHeight: 44, borderRadius: radius.sm })

    await fireEvent.press(button)
    expect(onUndo).toHaveBeenCalledTimes(1)
  })

  it('offers TalkBack a Dismiss action when it can be dismissed', async () => {
    const onDismiss = jest.fn()
    await render(
      <Toast
        message='Imported'
        onDismiss={onDismiss}
      />
    )

    const message = screen.getByLabelText('Imported')
    expect(message.props.accessibilityActions).toEqual([{ name: 'dismiss', label: 'Dismiss' }])

    await fireEvent(message, 'accessibilityAction', { nativeEvent: { actionName: 'dismiss' } })
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('renders the stories', async () => {
    await render(<Playground />)
    expect(screen.getByText('5 expenses imported from statement')).toBeTruthy()

    await render(<Tones />)
    expect(screen.getByText('This takes you over today’s safe amount')).toBeTruthy()

    await render(<Variants />)
    expect(screen.getByText('3 messages read on this phone')).toBeTruthy()

    await render(<AboveFooter />)
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy()

    await render(<LongAboveFooter />)
    expect(screen.getByText(/^12 expenses imported/)).toBeTruthy()

    await render(<Host />)
    // The host reads whether TalkBack is on, a promise.
    await act(async () => {})
    await fireEvent.press(screen.getByRole('button', { name: 'Show one with Undo (8 s)' }))
    expect(screen.getByText('Expense deleted')).toBeTruthy()
    await act(async () => hideToast())
  })
})
