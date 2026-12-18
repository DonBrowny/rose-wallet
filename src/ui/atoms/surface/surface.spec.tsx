import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { Surface } from './surface'
import * as stories from './surface.stories'

const { Playground, Tones, Dashed, Radius } = composeStories(stories)

const theme = light

function styleOf(testID: string) {
  return StyleSheet.flatten(screen.getByTestId(testID).props.style)
}

describe('Surface', () => {
  it('draws a card: surface1, a 1 px lineDefault border, md corners, clipped', async () => {
    await render(<Surface testID='card' />)

    expect(styleOf('card')).toMatchObject({
      backgroundColor: theme.colors.surface1,
      borderColor: theme.colors.lineDefault,
      borderWidth: 1,
      borderStyle: 'solid',
      borderRadius: theme.radius.md,
      overflow: 'hidden',
    })
  })

  it('uses the border only, not the card elevation as well', async () => {
    await render(<Surface testID='card' />)

    expect(styleOf('card').boxShadow).toBeUndefined()
  })

  it.each([
    ['inset', theme.colors.surfaceInset, theme.colors.lineDefault],
    ['selected', theme.colors.surfaceSelected, theme.colors.brandEdge],
    ['warning', theme.colors.warningFill, theme.colors.warningEdge],
    ['danger', theme.colors.dangerFill, theme.colors.dangerEdge],
  ] as const)('fills the %s tone and edges it with its token', async (tone, backgroundColor, borderColor) => {
    await render(
      <Surface
        testID='card'
        tone={tone}
      />
    )

    expect(styleOf('card')).toMatchObject({ backgroundColor, borderColor })
  })

  it('draws a dashed lineStrong edge, keeping the tone fill', async () => {
    await render(
      <Surface
        testID='card'
        tone='inset'
        dashed
      />
    )

    expect(styleOf('card')).toMatchObject({
      backgroundColor: theme.colors.surfaceInset,
      borderColor: theme.colors.lineStrong,
      borderStyle: 'dashed',
    })
  })

  it('takes the lg radius and a layout style', async () => {
    await render(
      <Surface
        testID='card'
        radius='lg'
        style={{ padding: 14 }}
      />
    )

    expect(styleOf('card')).toMatchObject({ borderRadius: theme.radius.lg, padding: 14 })
  })

  it.each([
    ['Playground', Playground],
    ['Tones', Tones],
    ['Dashed', Dashed],
    ['Radius', Radius],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
