import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { RadioList } from './radio-list'
import * as stories from './radio-list.stories'

const { Playground, States } = composeStories(stories)

const OPTIONS = [
  { value: 'a', label: 'Mine', detail: 'Your template' },
  { value: 'b', label: 'Built in one' },
]

describe('RadioList', () => {
  it('is a radio group whose options say whether they are chosen', async () => {
    await render(
      <RadioList
        testID='list'
        options={OPTIONS}
        value='a'
        onChange={() => {}}
        accessibilityLabel='Template'
      />
    )

    expect(screen.getByTestId('list').props).toMatchObject({
      accessibilityRole: 'radiogroup',
      accessibilityLabel: 'Template',
    })
    expect(screen.getByRole('radio', { name: 'Mine, Your template' }).props.accessibilityState).toEqual({
      checked: true,
    })
    expect(screen.getByRole('radio', { name: 'Built in one' }).props.accessibilityState).toEqual({ checked: false })
    expect(StyleSheet.flatten(screen.getByTestId('list-a').props.style)).toMatchObject({
      backgroundColor: light.colors.surfaceSelected,
      minHeight: 56,
    })
  })

  it('reports the option tapped', async () => {
    const onChange = jest.fn()
    await render(
      <RadioList
        options={OPTIONS}
        value='a'
        onChange={onChange}
        accessibilityLabel='Template'
      />
    )

    await fireEvent.press(screen.getByRole('radio', { name: 'Built in one' }))
    expect(onChange).toHaveBeenCalledWith('b')
  })

  it('selects in the Playground story', async () => {
    await render(<Playground />)
    await fireEvent.press(screen.getByRole('radio', { name: 'HDFC credit card, Built in' }))
    expect(screen.getByRole('radio', { name: 'HDFC credit card, Built in' }).props.accessibilityState).toEqual({
      checked: true,
    })
  })

  it('renders the States story', async () => {
    await render(<States />)
    expect(screen.getAllByRole('radio')).toHaveLength(5)
  })
})
