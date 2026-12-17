import CommunitySlider from '@react-native-community/slider'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet, View } from 'react-native'
import { Slider, type SliderProps } from './slider'
import { TRACK_HEIGHT, TRACK_INSET } from './slider.styles'
import * as stories from './slider.stories'

const { Playground, Values, Disabled } = composeStories(stories)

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

// The community slider (Android's SeekBar) inside the adjustable wrapper, with the theme's colours.
function nativeSlider() {
  return screen.UNSAFE_getByType(CommunitySlider)
}

// The View that stops touches to the native slider when disabled.
function touchGuard() {
  return screen.UNSAFE_getAllByType(View).find((view) => view.props.pointerEvents !== undefined)
}

// The empty track the slider draws behind the native one.
function drawnTrack() {
  return screen
    .UNSAFE_getAllByType(View)
    .map((view) => StyleSheet.flatten(view.props.style))
    .find((style) => style?.position === 'absolute' && style.height === TRACK_HEIGHT)
}

// The filled part the slider draws on its track: its width is a percentage of the track.
function drawnFill() {
  return screen
    .UNSAFE_getAllByType(View)
    .map((view) => StyleSheet.flatten(view.props.style))
    .find((style) => typeof style?.width === 'string' && style.width.endsWith('%'))
}

describe('Slider', () => {
  it('colours the fill and thumb brand, and the empty track sliderTrack', () => {
    render(<Slider {...budget} />)

    expect(nativeSlider().props).toMatchObject({
      minimumTrackTintColor: theme.colors.brand,
      maximumTrackTintColor: theme.colors.sliderTrack,
      thumbTintColor: theme.colors.brand,
    })
  })

  it('draws the empty track itself, at full strength, under the native track', () => {
    render(<Slider {...budget} />)

    expect(drawnTrack()).toMatchObject({
      left: TRACK_INSET,
      right: TRACK_INSET,
      backgroundColor: theme.colors.sliderTrack,
    })
  })

  it('takes the disabled colours when disabled, and stops touches around the native slider', () => {
    render(
      <Slider
        {...budget}
        disabled
      />
    )

    expect(nativeSlider().props).toMatchObject({
      minimumTrackTintColor: theme.colors.actionDisabledFg,
      maximumTrackTintColor: theme.colors.lineDefault,
      thumbTintColor: theme.colors.actionDisabledFg,
    })
    // The empty track is lineDefault when disabled, so the grey fill still stands out from it.
    expect(drawnTrack()?.backgroundColor).toBe(theme.colors.lineDefault)
    // Android's own disabled SeekBar hides the fill, so the native slider is never disabled.
    expect(nativeSlider().props.disabled).toBeUndefined()
    expect(touchGuard()?.props.pointerEvents).toBe('none')
  })

  it('takes touches when enabled', () => {
    render(<Slider {...budget} />)

    expect(touchGuard()?.props.pointerEvents).toBe('auto')
  })

  it('draws a 4 dp fill from the start of the track to the value', () => {
    render(<Slider {...budget} />)

    // 60,000 in 10,000 to 2,00,000.
    expect(drawnFill()).toMatchObject({
      width: `${((60000 - 10000) / (200000 - 10000)) * 100}%`,
      height: TRACK_HEIGHT,
      backgroundColor: theme.colors.brand,
    })
    expect(TRACK_HEIGHT).toBe(4)
  })

  it('moves the drawn fill with the thumb, before the caller updates the value', () => {
    render(<Slider {...budget} />)

    act(() => nativeSlider().props.onValueChange(200000))
    expect(drawnFill()?.width).toBe('100%')

    // Let go: the fill shows the caller's value again.
    act(() => nativeSlider().props.onSlidingComplete(200000))
    expect(drawnFill()?.width).toBe(`${((60000 - 10000) / (200000 - 10000)) * 100}%`)
  })

  it('draws the fill in the disabled foreground when disabled', () => {
    render(
      <Slider
        {...budget}
        disabled
      />
    )

    expect(drawnFill()?.backgroundColor).toBe(theme.colors.actionDisabledFg)
  })

  it('passes the value, range and step to the native slider', () => {
    render(<Slider {...budget} />)

    expect(nativeSlider().props).toMatchObject({ value: 60000, minimumValue: 10000, maximumValue: 200000, step: 2500 })
  })

  it('reports a value change from the native slider', () => {
    const onValueChange = jest.fn()
    const onSlidingComplete = jest.fn()
    render(
      <Slider
        {...budget}
        onValueChange={onValueChange}
        onSlidingComplete={onSlidingComplete}
      />
    )

    act(() => nativeSlider().props.onValueChange(62500))
    act(() => nativeSlider().props.onSlidingComplete(62500))

    expect(onValueChange).toHaveBeenCalledWith(62500)
    expect(onSlidingComplete).toHaveBeenCalledWith(62500)
  })

  describe('TalkBack', () => {
    it('is one adjustable element with a label and a formatted value', () => {
      render(<Slider {...budget} />)

      const slider = screen.getByRole('adjustable', { name: 'Monthly budget' })
      expect(slider.props.accessibilityValue).toEqual({ min: 10000, max: 200000, now: 60000, text: '₹60,000' })
      expect(slider.props.accessibilityActions).toEqual([{ name: 'increment' }, { name: 'decrement' }])
    })

    it('moves one step up and down', () => {
      const onValueChange = jest.fn()
      const onSlidingComplete = jest.fn()
      render(
        <Slider
          {...budget}
          onValueChange={onValueChange}
          onSlidingComplete={onSlidingComplete}
        />
      )
      const slider = screen.getByRole('adjustable')

      fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
      expect(onValueChange).toHaveBeenLastCalledWith(62500)
      expect(onSlidingComplete).toHaveBeenLastCalledWith(62500)

      fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } })
      expect(onValueChange).toHaveBeenLastCalledWith(57500)
    })

    it('stops at the ends of the range', () => {
      const onValueChange = jest.fn()
      render(
        <Slider
          {...budget}
          value={200000}
          onValueChange={onValueChange}
        />
      )

      fireEvent(screen.getByRole('adjustable'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })

      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('moves a twentieth of the range when there is no step', () => {
      const onValueChange = jest.fn()
      render(
        <Slider
          {...budget}
          minimumValue={0}
          maximumValue={100}
          value={50}
          step={0}
          onValueChange={onValueChange}
        />
      )

      fireEvent(screen.getByRole('adjustable'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })

      expect(onValueChange).toHaveBeenCalledWith(55)
    })

    it('does not move when disabled, and says it is disabled', () => {
      const onValueChange = jest.fn()
      render(
        <Slider
          {...budget}
          disabled
          onValueChange={onValueChange}
        />
      )
      const slider = screen.getByRole('adjustable')

      fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })

      expect(onValueChange).not.toHaveBeenCalled()
      expect(slider.props.accessibilityState).toEqual({ disabled: true })
    })
  })

  describe('stories', () => {
    it.each([
      ['Playground', Playground],
      ['Values', Values],
      ['Disabled', Disabled],
    ])('renders %s', (_, Story) => {
      render(<Story />)

      expect(screen.toJSON()).toBeTruthy()
    })

    it('updates the shown value when the slider moves', () => {
      render(<Playground />)

      fireEvent(screen.getByRole('adjustable'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })

      expect(screen.getByText('₹62,500')).toBeTruthy()
    })
  })
})
