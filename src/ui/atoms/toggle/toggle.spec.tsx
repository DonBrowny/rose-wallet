import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native'
import { Toggle } from './toggle'
import * as stories from './toggle.stories'

const { Playground, OnAndOff, Disabled, InARow } = composeStories(stories)

const theme = light

function toggle() {
  return screen.getByRole('switch')
}

function trackStyle() {
  return StyleSheet.flatten(toggle().props.style)
}

function thumbStyle() {
  const thumb = toggle().children[0] as unknown as { props: { style: StyleProp<ViewStyle> } }
  return StyleSheet.flatten(thumb.props.style) ?? {}
}

describe('Toggle', () => {
  it('draws on as a brand track with a bgScreen thumb at the end', () => {
    render(
      <Toggle
        value
        onValueChange={() => {}}
        accessibilityLabel='Carry budget'
      />
    )

    expect(trackStyle()).toMatchObject({
      width: 44,
      height: 26,
      backgroundColor: theme.colors.brand,
      borderColor: theme.colors.brand,
      borderRadius: theme.radius.chip,
      justifyContent: 'flex-end',
    })
    expect(thumbStyle()).toMatchObject({ width: 18, height: 18, backgroundColor: theme.colors.bgScreen })
  })

  it('draws off as an inset track with a lineStrong edge and an iconSubtle thumb at the start', () => {
    render(
      <Toggle
        value={false}
        onValueChange={() => {}}
        accessibilityLabel='Carry budget'
      />
    )

    expect(trackStyle()).toMatchObject({
      backgroundColor: theme.colors.surfaceInset,
      borderColor: theme.colors.lineStrong,
      justifyContent: 'flex-start',
    })
    expect(thumbStyle().backgroundColor).toBe(theme.colors.iconSubtle)
  })

  it('reports the new value on a tap', () => {
    const onValueChange = jest.fn()
    render(
      <Toggle
        value={false}
        onValueChange={onValueChange}
        accessibilityLabel='Carry budget'
      />
    )

    fireEvent.press(toggle())
    expect(onValueChange).toHaveBeenLastCalledWith(true)
  })

  it('reports off when tapped on', () => {
    const onValueChange = jest.fn()
    render(
      <Toggle
        value
        onValueChange={onValueChange}
        accessibilityLabel='Carry budget'
      />
    )

    fireEvent.press(toggle())
    expect(onValueChange).toHaveBeenLastCalledWith(false)
  })

  it('is a switch to TalkBack, with its label and checked state', () => {
    render(
      <Toggle
        value
        onValueChange={() => {}}
        accessibilityLabel='Carry budget into future months'
      />
    )

    const element = screen.getByRole('switch', { name: 'Carry budget into future months' })
    expect(element.props.accessibilityState).toEqual({ checked: true, disabled: false })
  })

  it('has a 44 high touch target', () => {
    render(
      <Toggle
        value
        onValueChange={() => {}}
      />
    )

    const { top, bottom } = toggle().props.hitSlop
    expect(26 + top + bottom).toBe(44)
  })

  it('ignores taps when disabled, and draws the disabled colours', () => {
    const onValueChange = jest.fn()
    render(
      <Toggle
        value
        disabled
        onValueChange={onValueChange}
      />
    )

    fireEvent.press(toggle())

    expect(onValueChange).not.toHaveBeenCalled()
    expect(toggle().props.accessibilityState).toEqual({ checked: true, disabled: true })
    expect(trackStyle()).toMatchObject({
      backgroundColor: theme.colors.actionDisabledBg,
      borderColor: theme.colors.lineDefault,
    })
    expect(thumbStyle().backgroundColor).toBe(theme.colors.actionDisabledFg)
  })

  describe('stories', () => {
    it.each([
      ['Playground', Playground],
      ['OnAndOff', OnAndOff],
      ['Disabled', Disabled],
      ['InARow', InARow],
    ])('renders %s', (_, Story) => {
      render(<Story />)

      expect(screen.toJSON()).toBeTruthy()
    })

    it('switches when tapped', () => {
      render(<Playground />)

      fireEvent.press(toggle())

      expect(toggle().props.accessibilityState.checked).toBe(false)
    })
  })
})
