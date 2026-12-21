import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ProgressBar, type ProgressBarProps } from './progress-bar'
import * as stories from './progress-bar.stories'
import { clampProgress } from './progress-bar.styles'

const { Playground, Budget, Categories, Ends } = composeStories(stories)

const colors = light.colors

async function renderBar(props: ProgressBarProps) {
  await render(
    <ProgressBar
      testID='bar'
      {...props}
    />
  )
  return {
    track: StyleSheet.flatten(screen.getByTestId('bar', { includeHiddenElements: true }).props.style),
    fill: StyleSheet.flatten(screen.getByTestId('bar-fill', { includeHiddenElements: true }).props.style),
  }
}

describe('ProgressBar', () => {
  it('draws a 4 dp gaugeTrack with a brand fill up to the value', async () => {
    const { track, fill } = await renderBar({ value: 0.62 })

    expect(track).toMatchObject({ height: 4, borderRadius: light.radius.chip, backgroundColor: colors.gaugeTrack })
    expect(fill).toMatchObject({ width: '62%', backgroundColor: colors.brand })
  })

  it('draws the 2 dp bar', async () => {
    expect((await renderBar({ value: 0.5, height: 2 })).track.height).toBe(2)
  })

  it('fills in the colour of a category slot', async () => {
    expect((await renderBar({ value: 0.5, slot: 2 })).fill.backgroundColor).toBe(light.categories[2].icon)
  })

  it('fills in the neutral colour for a category with no slot', async () => {
    expect((await renderBar({ value: 0.5, slot: null })).fill.backgroundColor).toBe(light.categoryNeutral.border)
  })

  it('fills with danger when over budget', async () => {
    expect((await renderBar({ value: 1.12, over: true })).fill).toMatchObject({
      width: '100%',
      backgroundColor: colors.danger,
    })
  })

  it.each([
    [-0.5, 0],
    [0, 0],
    [0.25, 0.25],
    [1, 1],
    [3, 1],
    [Number.NaN, 0],
  ])('clamps %s to %s', (value, expected) => {
    expect(clampProgress(value)).toBe(expected)
  })

  it('is hidden from TalkBack without a label', async () => {
    await renderBar({ value: 0.5 })

    expect(screen.queryByTestId('bar')).toBeNull()
  })

  it('is a progress bar with a percentage when given a label', async () => {
    await renderBar({ value: 0.555, accessibilityLabel: 'Import progress' })

    const bar = screen.getByRole('progressbar', { name: 'Import progress' })
    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 56 })
  })

  it.each([
    ['Playground', Playground],
    ['Budget', Budget],
    ['Categories', Categories],
    ['Ends', Ends],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
