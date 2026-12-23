import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import * as stories from './coachmark.stories'

const { Playground, States } = composeStories(stories)

const styleOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style)

describe('Coachmark', () => {
  it('is drawn inverted, like the toast', async () => {
    await render(<Playground testID='tip' />)

    expect(styleOf('tip')).toMatchObject({
      backgroundColor: light.colors.textPrimary,
      borderRadius: light.radius.lg,
      boxShadow: light.elevation.dialog.boxShadow,
    })
    expect(StyleSheet.flatten(screen.getByText('About message formats').props.style).color).toBe(light.colors.bgScreen)
    expect(styleOf('tip-next').backgroundColor).toBe(light.colors.bgScreen)
    expect(StyleSheet.flatten(screen.getByText('Next').props.style).color).toBe(light.colors.textPrimary)
  })

  it('points up from under its element, and down from over it', async () => {
    const { rerender } = await render(<Playground testID='tip' />)
    expect(styleOf('tip-arrow')).toMatchObject({ top: -7, left: 60 })

    await rerender(
      <Playground
        testID='tip'
        side='above'
        arrowLeft={280}
      />
    )
    expect(styleOf('tip-arrow')).toMatchObject({ bottom: -7, left: 280 })
    expect(styleOf('tip-arrow').top).toBeUndefined()
  })

  it('has no shadow over its element, which the shadow would fall on, but keeps its outline', async () => {
    await render(
      <Playground
        testID='tip'
        side='above'
      />
    )

    expect(styleOf('tip').boxShadow).toBeUndefined()
    // The dark themes draw the outline; Light has none.
    const { borderWidth, borderColor } = light.elevation.dialog
    expect(styleOf('tip')).toMatchObject({ borderWidth, borderColor })
  })

  it('says its step, and calls Skip and Next', async () => {
    const onNext = jest.fn()
    const onSkip = jest.fn()
    await render(
      <Playground
        onNext={onNext}
        onSkip={onSkip}
      />
    )

    expect(screen.getByText('1/2')).toBeTruthy()
    expect(screen.getByLabelText(/^Tip 1 of 2: About message formats\. Each card groups bank SMS/)).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }))
    expect(onNext).toHaveBeenCalledTimes(1)
    expect(onSkip).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Skip' }))
    expect(onSkip).toHaveBeenCalledTimes(1)
  })

  it('takes a touch of at least 44 on both buttons', async () => {
    await render(<Playground testID='tip' />)

    for (const name of ['tip-skip', 'tip-next']) {
      const { top, bottom } = screen.getByTestId(name).props.hitSlop
      expect(styleOf(name).height + top + bottom).toBeGreaterThanOrEqual(44)
    }
  })

  it('renders every state', async () => {
    await render(<States />)

    expect(screen.getByText('2/2')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Got it' })).toBeTruthy()
  })
})
