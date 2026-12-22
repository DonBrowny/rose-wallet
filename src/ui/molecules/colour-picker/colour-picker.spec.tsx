import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ColourPicker } from './colour-picker'
import * as stories from './colour-picker.stories'

const { Playground, Chosen, FirstChosen, Narrow } = composeStories(stories)
const { colors, categories } = light

describe('ColourPicker', () => {
  it('offers the ten colour slots, the chosen one checked and ringed in brand', async () => {
    await render(<Chosen />)

    const radios = screen.getAllByRole('radio')
    expect(radios.map((radio) => radio.props.accessibilityLabel)).toEqual(
      Array.from({ length: 10 }, (_, index) => `Colour ${index + 1}`)
    )
    expect(screen.getByRole('radio', { name: 'Colour 7' }).props.accessibilityState).toEqual({ checked: true })
    expect(StyleSheet.flatten(screen.getByTestId('colour-picker-6-ring').props.style).borderColor).toBe(colors.brand)
    expect(screen.queryByTestId('colour-picker-0-ring')).toBeNull()
  })

  it('draws each slot as its tint with a dot in its colour', async () => {
    await render(<Chosen />)

    const swatch = screen.getByTestId('colour-picker-2')
    const [dot] = swatch.children
    expect(StyleSheet.flatten(swatch.props.style).backgroundColor).toBe(categories[2].tint)
    expect(typeof dot !== 'string' && StyleSheet.flatten(dot.props.style).backgroundColor).toBe(categories[2].icon)
  })

  it('lays the slots out six to a row', async () => {
    await render(<FirstChosen />)

    const first = screen.getByRole('radio', { name: 'Colour 1' })
    expect(first.parent?.children).toHaveLength(6)
    expect(screen.getByRole('radio', { name: 'Colour 7' }).parent?.children).toHaveLength(4)
    expect(StyleSheet.flatten(screen.getByRole('radio', { name: 'Colour 3' }).props.style).opacity).toBe(0.7)
  })

  it('gives the slot tapped', async () => {
    const onChange = jest.fn()
    await render(
      <ColourPicker
        value={0}
        onChange={onChange}
      />
    )

    await fireEvent.press(screen.getByRole('radio', { name: 'Colour 10' }))
    expect(onChange).toHaveBeenCalledWith(9)
  })

  it('moves the ring in the playground, and renders at 360 dp', async () => {
    await render(<Playground />)
    await fireEvent.press(screen.getByRole('radio', { name: 'Colour 2' }))
    expect(screen.getByRole('radio', { name: 'Colour 2' }).props.accessibilityState).toEqual({ checked: true })

    await render(<Narrow />)
    expect(screen.getAllByRole('radio')).toHaveLength(10)
  })
})
