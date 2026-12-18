import { getIcon } from '@/test-utils/host-queries'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { GalleryVerticalEnd, List } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { Segmented, type SegmentedOption } from './segmented'
import * as stories from './segmented.stories'

const { Playground, Selected } = composeStories(stories)

const theme = light

const options: SegmentedOption<'card' | 'list'>[] = [
  { value: 'card', icon: GalleryVerticalEnd, accessibilityLabel: 'Card view' },
  { value: 'list', icon: List, accessibilityLabel: 'List view' },
]

function option(name: string) {
  return screen.getByRole('radio', { name })
}

function styleOf(name: string) {
  return StyleSheet.flatten(option(name).props.style)
}

describe('Segmented', () => {
  it('draws an inset well with a lineDefault edge', async () => {
    await render(
      <Segmented
        testID='views'
        options={options}
        value='card'
        onChange={() => {}}
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('views').props.style)).toMatchObject({
      padding: 2,
      gap: 2,
      backgroundColor: theme.colors.surfaceInset,
      borderColor: theme.colors.lineDefault,
      borderRadius: theme.radius.md,
    })
  })

  it('fills the selected option with actionPrimaryBg and an actionPrimaryFg icon', async () => {
    await render(
      <Segmented
        options={options}
        value='card'
        onChange={() => {}}
      />
    )

    expect(styleOf('Card view')).toMatchObject({
      backgroundColor: theme.colors.actionPrimaryBg,
      borderRadius: theme.radius.sm,
    })
    expect(styleOf('List view').backgroundColor).toBeUndefined()
    expect(getIcon(GalleryVerticalEnd).props.stroke).toBe(theme.colors.actionPrimaryFg)
    expect(getIcon(List).props.stroke).toBe(theme.colors.textSubtle)
  })

  it('reports the tapped option', async () => {
    const onChange = jest.fn()
    await render(
      <Segmented
        options={options}
        value='card'
        onChange={onChange}
      />
    )

    await fireEvent.press(option('List view'))

    expect(onChange).toHaveBeenCalledWith('list')
  })

  it('does not report a tap on the selected option', async () => {
    const onChange = jest.fn()
    await render(
      <Segmented
        options={options}
        value='card'
        onChange={onChange}
      />
    )

    await fireEvent.press(option('Card view'))

    expect(onChange).not.toHaveBeenCalled()
  })

  it('is a radio group to TalkBack, each option labelled and checked when selected', async () => {
    await render(
      <Segmented
        options={options}
        value='list'
        onChange={() => {}}
        accessibilityLabel='View'
      />
    )

    // The group is not itself focusable: TalkBack moves between the options.
    expect(screen.getByLabelText('View').props.accessibilityRole).toBe('radiogroup')
    expect(option('Card view').props.accessibilityState).toEqual({ checked: false })
    expect(option('List view').props.accessibilityState).toEqual({ checked: true })
  })

  describe('stories', () => {
    it.each([
      ['Playground', Playground],
      ['Selected', Selected],
    ])('renders %s', async (_, Story) => {
      await render(<Story />)

      expect(screen.toJSON()).toBeTruthy()
    })

    it('changes the selected option when tapped', async () => {
      await render(<Playground />)

      await fireEvent.press(option('List view'))

      expect(option('List view').props.accessibilityState).toEqual({ checked: true })
    })
  })
})
