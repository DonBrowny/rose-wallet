import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { Badge } from './badge'
import * as stories from './badge.stories'

const { Playground, Tones, Neutral, Selected, Positive, Warning, Danger } = composeStories(stories)

const theme = light

describe('Badge', () => {
  it('draws a neutral badge by default: no fill, a lineStrong edge, textMuted text in meta', async () => {
    await render(
      <Badge
        testID='badge'
        label='Draft'
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('badge').props.style)).toMatchObject({
      backgroundColor: undefined,
      borderColor: theme.colors.lineStrong,
      borderRadius: theme.radius.chip,
    })
    expect(StyleSheet.flatten(screen.getByText('Draft').props.style)).toMatchObject({
      color: theme.colors.textMuted,
      fontSize: typography.meta.fontSize,
    })
  })

  it.each([
    ['selected', theme.colors.surfaceSelected, theme.colors.brandEdge, theme.colors.brandOnSelected],
    ['positive', theme.colors.positiveFill, theme.colors.positiveEdge, theme.colors.positiveText],
    ['warning', theme.colors.warningFill, theme.colors.warningEdge, theme.colors.warningText],
    ['danger', theme.colors.dangerFill, theme.colors.dangerEdge, theme.colors.dangerText],
  ] as const)(
    'draws the %s tone in its fill, edge and text colours',
    async (tone, backgroundColor, borderColor, color) => {
      await render(
        <Badge
          testID='badge'
          tone={tone}
          label='Label'
        />
      )

      expect(StyleSheet.flatten(screen.getByTestId('badge').props.style)).toMatchObject({
        backgroundColor,
        borderColor,
      })
      expect(StyleSheet.flatten(screen.getByText('Label').props.style).color).toBe(color)
    }
  )

  it.each([
    ['Playground', Playground],
    ['Tones', Tones],
    ['Neutral', Neutral],
    ['Selected', Selected],
    ['Positive', Positive],
    ['Warning', Warning],
    ['Danger', Danger],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
