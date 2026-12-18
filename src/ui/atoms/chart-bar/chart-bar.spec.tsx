import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ChartBar } from './chart-bar'
import * as stories from './chart-bar.stories'
import type { ChartBarState } from './chart-bar.styles'

const { Playground, States, History } = composeStories(stories)

const colors = light.colors

async function renderBar(state: ChartBarState, height = 70) {
  await render(
    <ChartBar
      testID='bar'
      state={state}
      height={height}
    />
  )
  return StyleSheet.flatten(screen.getByTestId('bar', { includeHiddenElements: true }).props.style)
}

describe('ChartBar', () => {
  it.each([
    ['under', colors.surface2, colors.lineStrong],
    ['over', colors.dangerFill, colors.dangerEdge],
    ['current', colors.brand, colors.brand],
  ] as const)('draws %s in its fill and border', async (state, fill, border) => {
    expect(await renderBar(state)).toMatchObject({ backgroundColor: fill, borderColor: border, borderWidth: 1 })
  })

  it('is as high as it is told, with rounder top corners than bottom ones', async () => {
    expect(await renderBar('under', 87)).toMatchObject({
      height: 87,
      borderTopLeftRadius: light.radius.sm,
      borderTopRightRadius: light.radius.sm,
      borderBottomLeftRadius: light.radius.sm / 2,
      borderBottomRightRadius: light.radius.sm / 2,
    })
  })

  it('draws a negative height as nothing', async () => {
    expect((await renderBar('under', -4)).height).toBe(0)
  })

  it('is hidden from TalkBack without a label', async () => {
    await renderBar('current')

    expect(screen.queryByTestId('bar')).toBeNull()
  })

  it('is an image with a label when given one', async () => {
    await render(
      <ChartBar
        state='over'
        height={100}
        accessibilityLabel='April, ₹61,840, over budget'
      />
    )

    expect(screen.getByRole('image', { name: 'April, ₹61,840, over budget' })).toBeTruthy()
  })

  it.each([
    ['Playground', Playground],
    ['States', States],
    ['History', History],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
