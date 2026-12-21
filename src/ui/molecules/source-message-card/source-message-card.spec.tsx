import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { MessageSquareText } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { SourceMessageCard } from './source-message-card'
import * as stories from './source-message-card.stories'

const { Playground, Forms } = composeStories(stories)

const SMS = 'Rs.480.00 debited from a/c XX4412 to BLUE TOKAI.'

function styleOf(testID: string) {
  return StyleSheet.flatten(screen.getByTestId(testID).props.style)
}

describe('SourceMessageCard', () => {
  it('on detail: a dashed inset card with the heading, the text in mono and the footnote', async () => {
    await render(
      <SourceMessageCard
        testID='card'
        icon={MessageSquareText}
        heading='Parsed from this message'
        text={SMS}
        footnote='Kept encrypted on this phone'
      />
    )

    expect(styleOf('card')).toMatchObject({
      backgroundColor: light.colors.surfaceInset,
      borderColor: light.colors.lineStrong,
      borderStyle: 'dashed',
      paddingVertical: 14,
      paddingHorizontal: 14,
    })
    expect(StyleSheet.flatten(screen.getByText('Parsed from this message').props.style)).toMatchObject({
      fontSize: typography.label.fontSize,
      textTransform: 'uppercase',
      color: light.colors.textSubtle,
    })
    expect(StyleSheet.flatten(screen.getByText(SMS).props.style)).toMatchObject({
      fontSize: typography.mono.fontSize,
      color: light.colors.textMuted,
    })
    expect(screen.getByText('Kept encrypted on this phone')).toBeTruthy()
  })

  it('on edit: a solid inset card with the sender, the date and the footnote', async () => {
    await render(
      <SourceMessageCard
        testID='card'
        form='edit'
        icon={MessageSquareText}
        title='AD-ICICIT-S'
        date='14 Dec · 9:21 AM'
        text={SMS}
        footnote='The message stays as it arrived; only this expense changes.'
      />
    )

    expect(styleOf('card')).toMatchObject({
      borderColor: light.colors.lineDefault,
      borderStyle: 'solid',
      paddingVertical: 13,
    })
    expect(StyleSheet.flatten(screen.getByText('AD-ICICIT-S').props.style)).toMatchObject({
      fontSize: typography.caption.fontSize,
      fontFamily: light.fonts.body[600],
    })
    expect(StyleSheet.flatten(screen.getByText('14 Dec · 9:21 AM').props.style)).toMatchObject({
      color: light.colors.textSubtle,
    })
    expect(screen.getByText('The message stays as it arrived; only this expense changes.')).toBeTruthy()
  })

  it('lets the message be selected and copied', async () => {
    await render(<Playground />)

    expect(screen.getByText(/Rs\.560\.00/).props.selectable).toBe(true)
  })

  it.each([
    ['Playground', Playground],
    ['Forms', Forms],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
