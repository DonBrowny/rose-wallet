import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { StepDots } from './step-dots'
import * as stories from './step-dots.stories'

const { Playground, Dots, Indicator, Thin } = composeStories(stories)

function styleOf(testID: string) {
  return StyleSheet.flatten(screen.getByTestId(testID).props.style)
}

describe('StepDots', () => {
  it('draws a 3 dp bar per step: done up to the current step in brand, the rest in gaugeTrack', async () => {
    await render(
      <StepDots
        testID='steps'
        total={4}
        step={2}
      />
    )

    const colors = [0, 1, 2, 3].map((index) => styleOf(`steps-bar-${index}`).backgroundColor)
    expect(colors).toEqual([light.colors.brand, light.colors.brand, light.colors.gaugeTrack, light.colors.gaugeTrack])
    expect(styleOf('steps-bar-0')).toMatchObject({ height: 3, flex: 1, borderRadius: light.radius.chip })
    expect(styleOf('steps-bars').gap).toBe(6)
  })

  it('draws thin bars 2 dp high', async () => {
    await render(
      <StepDots
        testID='steps'
        total={3}
        step={1}
        size='thin'
      />
    )

    expect(styleOf('steps-bar-0').height).toBe(2)
    expect(styleOf('steps-bar-2').height).toBe(2)
  })

  it.each([
    [0, [light.colors.gaugeTrack, light.colors.gaugeTrack]],
    [2, [light.colors.brand, light.colors.brand]],
  ])('at step %s of 2 draws the bars %j', async (step, expected) => {
    await render(
      <StepDots
        testID='steps'
        total={2}
        step={step}
      />
    )

    expect([0, 1].map((index) => styleOf(`steps-bar-${index}`).backgroundColor)).toEqual(expected)
  })

  it('holds the bars, not the label, to the width', async () => {
    await render(
      <StepDots
        testID='steps'
        total={3}
        step={2}
        width={120}
        label='Step 2 of 3 · Columns'
      />
    )

    expect(styleOf('steps-bars').width).toBe(120)
    expect(styleOf('steps')?.width).toBeUndefined()
  })

  it('draws the label under the bars in the label token, textSubtle', async () => {
    await render(
      <StepDots
        total={3}
        step={2}
        label='Step 2 of 3 · Columns'
      />
    )

    expect(StyleSheet.flatten(screen.getByText('Step 2 of 3 · Columns').props.style)).toMatchObject({
      fontSize: typography.label.fontSize,
      textTransform: 'uppercase',
      color: light.colors.textSubtle,
      marginTop: 9,
    })
  })

  it('reads the step for TalkBack', async () => {
    await render(
      <StepDots
        total={3}
        step={1}
      />
    )

    expect(screen.getByLabelText('Step 1 of 3')).toBeTruthy()
  })

  it('reads the label for TalkBack when there is one', async () => {
    await render(
      <StepDots
        total={3}
        step={2}
        label='Step 2 of 3 · Columns'
      />
    )

    expect(screen.getByLabelText('Step 2 of 3 · Columns')).toBeTruthy()
  })

  it.each([
    ['Playground', Playground],
    ['Dots', Dots],
    ['Indicator', Indicator],
    ['Thin', Thin],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
