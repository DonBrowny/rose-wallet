import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { Inbox } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { Toast } from './toast'
import * as stories from './toast.stories'

const { Playground, Tones, Variants } = composeStories(stories)

const { colors, radius } = light

function toastStyle() {
  return StyleSheet.flatten(screen.getByTestId('toast').props.style)
}

describe('Toast', () => {
  it('draws info on surfaceSelected with a brandEdge border and brandOnSelected text', () => {
    render(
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
      borderWidth: 1,
      backgroundColor: colors.surfaceSelected,
      borderColor: colors.brandEdge,
    })
    expect(StyleSheet.flatten(screen.getByText('5 expenses imported from statement').props.style)).toMatchObject({
      fontSize: typography.caption.fontSize,
      color: colors.brandOnSelected,
    })
  })

  it('draws warning on warningFill with a warningEdge border, warningText and a warningIcon icon', () => {
    render(
      <Toast
        testID='toast'
        tone='warning'
        message='This takes you over today’s safe amount'
      />
    )

    expect(toastStyle()).toMatchObject({
      backgroundColor: colors.warningFill,
      borderColor: colors.warningEdge,
    })
    expect(StyleSheet.flatten(screen.getByText('This takes you over today’s safe amount').props.style)).toMatchObject({
      color: colors.warningText,
    })
    const icons = screen
      .getByTestId('toast')
      .findAll((node: { props: { size?: number; color?: string } }) => node.props.size === 17)
    expect(icons.some((node: { props: { color?: string } }) => node.props.color === colors.warningIcon)).toBe(true)
  })

  it('is read by TalkBack as one polite live message', () => {
    render(
      <Toast
        testID='toast'
        message='5 expenses imported from statement'
      />
    )

    expect(screen.getByTestId('toast').props).toMatchObject({
      accessible: true,
      accessibilityLabel: '5 expenses imported from statement',
      accessibilityLiveRegion: 'polite',
    })
  })

  it('takes an icon of its own', () => {
    render(
      <Toast
        testID='toast'
        icon={Inbox}
        message='3 messages'
      />
    )

    expect(screen.getByTestId('toast').findByType(Inbox)).toBeTruthy()
  })

  it('renders the stories', () => {
    render(<Playground />)
    expect(screen.getByText('5 expenses imported from statement')).toBeTruthy()

    render(<Tones />)
    expect(screen.getByText('This takes you over today’s safe amount')).toBeTruthy()

    render(<Variants />)
    expect(screen.getByText('3 messages read on this phone')).toBeTruthy()
  })
})
