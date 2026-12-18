import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { SwipeStamp } from './swipe-stamp'
import * as stories from './swipe-stamp.stories'

const { Playground, Add, Skip, OnACard } = composeStories(stories)

const theme = light

describe('SwipeStamp', () => {
  it.each([
    ['add', 'Add', theme.colors.surfaceSelected, theme.colors.brand, theme.colors.brandOnSelected],
    ['skip', 'Skip', theme.colors.surface2, theme.colors.lineStrong, theme.colors.textMuted],
  ] as const)(
    'draws %s in its fill, edge and text colours',
    async (kind, label, backgroundColor, borderColor, color) => {
      await render(
        <SwipeStamp
          testID='stamp'
          kind={kind}
        />
      )

      expect(StyleSheet.flatten(screen.getByTestId('stamp').props.style)).toMatchObject({
        backgroundColor,
        borderColor,
        borderRadius: theme.radius.chip,
      })
      expect(StyleSheet.flatten(screen.getByText(label).props.style).color).toBe(color)
    }
  )

  it('draws the word in capitals with the label token, semibold', async () => {
    await render(<SwipeStamp kind='add' />)

    expect(StyleSheet.flatten(screen.getByText('Add').props.style)).toMatchObject({
      fontSize: typography.label.fontSize,
      textTransform: 'uppercase',
      fontFamily: theme.fonts.body[600],
    })
  })

  it('takes a position from style', async () => {
    await render(
      <SwipeStamp
        testID='stamp'
        kind='skip'
        style={{ position: 'absolute', top: 16, left: 16 }}
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('stamp').props.style)).toMatchObject({
      position: 'absolute',
      top: 16,
      left: 16,
    })
  })

  it.each([
    ['Playground', Playground],
    ['Add', Add],
    ['Skip', Skip],
    ['OnACard', OnACard],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
