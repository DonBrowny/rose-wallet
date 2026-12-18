import { queryAllByHostType } from '@/test-utils/host-queries'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { act, fireEvent, render as renderTree, screen } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { StyleSheet } from 'react-native'
import { GestureHandlerRootView, State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { Slider, type SliderProps } from './slider'
import { THUMB_INSET, THUMB_SIZE, TRACK_HEIGHT } from './slider.styles'
import * as stories from './slider.stories'

const { Playground, Values, Disabled } = composeStories(stories)

// Gesture Handler 3's GestureDetector throws, in Jest too, unless GestureHandlerRootView is around it. In the app
// the root layout has one; here each rendered tree gets its own.
function render(element: ReactElement) {
  return renderTree(element, { wrapper: GestureHandlerRootView })
}

const theme = light

const budget: SliderProps = {
  value: 60000,
  onValueChange: () => {},
  minimumValue: 10000,
  maximumValue: 200000,
  step: 2500,
  accessibilityLabel: 'Monthly budget',
  formatValue: (value) => `₹${value.toLocaleString('en-IN')}`,
}

// The slider in these specs is 320 wide, so the thumb's centre travels 300.
const WIDTH = 320
const TRAVEL = WIDTH - 2 * THUMB_INSET

async function layOut() {
  await fireEvent(screen.getByRole('adjustable'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: WIDTH, height: 44 } },
  })
}

// The x of a touch on the slider at `fraction` of the range.
function xAt(fraction: number) {
  return THUMB_INSET + fraction * TRAVEL
}

function drag(...xs: number[]) {
  const [first, ...rest] = xs
  fireGestureHandler(getByGestureTestId('slider-pan'), [
    { state: State.BEGAN, x: first },
    { state: State.ACTIVE, x: first },
    ...rest.map((x) => ({ state: State.ACTIVE, x })),
    { state: State.END, x: xs[xs.length - 1] },
  ])
}

function stylesWith(match: (style: Record<string, unknown>) => boolean) {
  return queryAllByHostType('View')
    .filter((view) => {
      const style = StyleSheet.flatten(view.props.style) as Record<string, unknown> | undefined
      return style ? match(style) : false
    })
    .map((view) => StyleSheet.flatten(view.props.style) as Record<string, unknown>)
}

describe('Slider', () => {
  it('draws a 4 dp track with round ends in sliderTrack, and the fill and a 20 dp thumb in brand', async () => {
    await render(<Slider {...budget} />)

    expect(stylesWith((style) => style.backgroundColor === theme.colors.sliderTrack)[0]).toMatchObject({
      height: TRACK_HEIGHT,
      borderRadius: TRACK_HEIGHT / 2,
    })
    expect(
      stylesWith((style) => style.backgroundColor === theme.colors.brand && style.height === TRACK_HEIGHT)
    ).toHaveLength(1)
    expect(
      stylesWith((style) => style.backgroundColor === theme.colors.brand && style.width === THUMB_SIZE)[0]
    ).toMatchObject({
      height: THUMB_SIZE,
      borderRadius: THUMB_SIZE / 2,
    })
    expect([TRACK_HEIGHT, THUMB_SIZE]).toEqual([4, 20])
  })

  it('takes the disabled colours when disabled: the fill and thumb on a lineDefault track', async () => {
    await render(
      <Slider
        {...budget}
        disabled
      />
    )

    expect(stylesWith((style) => style.backgroundColor === theme.colors.lineDefault)).toHaveLength(1)
    expect(stylesWith((style) => style.backgroundColor === theme.colors.actionDisabledFg)).toHaveLength(2)
    expect(stylesWith((style) => style.backgroundColor === theme.colors.brand)).toHaveLength(0)
  })

  it('moves to a touch and follows a drag, snapping to the step', async () => {
    const onValueChange = jest.fn()
    const onSlidingComplete = jest.fn()
    await render(
      <Slider
        {...budget}
        onValueChange={onValueChange}
        onSlidingComplete={onSlidingComplete}
      />
    )
    await layOut()

    // Halfway is 1,05,000; three quarters is 1,52,500 (both on the 2,500 step).
    await act(async () => drag(xAt(0.5), xAt(0.75)))

    expect(onValueChange.mock.calls).toEqual([[105000], [152500]])
    expect(onSlidingComplete).toHaveBeenCalledTimes(1)
    expect(onSlidingComplete).toHaveBeenCalledWith(152500)
  })

  it('stops at the ends of the track', async () => {
    const onValueChange = jest.fn()
    await render(
      <Slider
        {...budget}
        onValueChange={onValueChange}
      />
    )
    await layOut()

    await act(async () => drag(xAt(0.5), -50, WIDTH + 50))

    expect(onValueChange.mock.calls).toEqual([[105000], [10000], [200000]])
  })

  it('ends where the finger lifts', async () => {
    const onSlidingComplete = jest.fn()
    await render(
      <Slider
        {...budget}
        onSlidingComplete={onSlidingComplete}
      />
    )
    await layOut()

    await act(async () =>
      fireGestureHandler(getByGestureTestId('slider-pan'), [
        { state: State.BEGAN, x: xAt(0) },
        { state: State.ACTIVE, x: xAt(0) },
        { state: State.END, x: xAt(1) },
      ])
    )

    expect(onSlidingComplete).toHaveBeenCalledWith(200000)
  })

  it('does not move when disabled', async () => {
    const onValueChange = jest.fn()
    await render(
      <Slider
        {...budget}
        disabled
        onValueChange={onValueChange}
      />
    )
    await layOut()

    await act(async () => drag(xAt(0.5), xAt(1)))

    expect(onValueChange).not.toHaveBeenCalled()
  })

  describe('TalkBack', () => {
    it('is one adjustable element with a label and a formatted value', async () => {
      await render(<Slider {...budget} />)

      const slider = screen.getByRole('adjustable', { name: 'Monthly budget' })
      expect(slider.props.accessibilityValue).toEqual({ min: 10000, max: 200000, now: 60000, text: '₹60,000' })
      expect(slider.props.accessibilityActions).toEqual([{ name: 'increment' }, { name: 'decrement' }])
    })

    it('moves one step up and down', async () => {
      const onValueChange = jest.fn()
      const onSlidingComplete = jest.fn()
      await render(
        <Slider
          {...budget}
          onValueChange={onValueChange}
          onSlidingComplete={onSlidingComplete}
        />
      )
      const slider = screen.getByRole('adjustable')

      await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
      expect(onValueChange).toHaveBeenLastCalledWith(62500)
      expect(onSlidingComplete).toHaveBeenLastCalledWith(62500)

      await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } })
      expect(onValueChange).toHaveBeenLastCalledWith(57500)
    })

    it('stops at the ends of the range', async () => {
      const onValueChange = jest.fn()
      await render(
        <Slider
          {...budget}
          value={200000}
          onValueChange={onValueChange}
        />
      )

      await fireEvent(screen.getByRole('adjustable'), 'accessibilityAction', {
        nativeEvent: { actionName: 'increment' },
      })

      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('moves a twentieth of the range when there is no step', async () => {
      const onValueChange = jest.fn()
      await render(
        <Slider
          {...budget}
          minimumValue={0}
          maximumValue={100}
          value={50}
          step={0}
          onValueChange={onValueChange}
        />
      )

      await fireEvent(screen.getByRole('adjustable'), 'accessibilityAction', {
        nativeEvent: { actionName: 'increment' },
      })

      expect(onValueChange).toHaveBeenCalledWith(55)
    })

    it('does not move when disabled, and says it is disabled', async () => {
      const onValueChange = jest.fn()
      await render(
        <Slider
          {...budget}
          disabled
          onValueChange={onValueChange}
        />
      )
      const slider = screen.getByRole('adjustable')

      await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })

      expect(onValueChange).not.toHaveBeenCalled()
      expect(slider.props.accessibilityState).toEqual({ disabled: true })
    })
  })

  describe('stories', () => {
    it.each([
      ['Playground', Playground],
      ['Values', Values],
      ['Disabled', Disabled],
    ])('renders %s', async (_, Story) => {
      await render(<Story />)

      expect(screen.toJSON()).toBeTruthy()
    })

    it('updates the shown value when the slider moves', async () => {
      await render(<Playground />)

      await fireEvent(screen.getByRole('adjustable'), 'accessibilityAction', {
        nativeEvent: { actionName: 'increment' },
      })

      expect(screen.getByText('₹62,500')).toBeTruthy()
    })
  })
})
