import { categoryColors } from '@/theme/expense-tokens'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { Plus } from 'lucide-react-native'
import { Icon } from './icon'
import * as stories from './icon.stories'

const { Playground, Sizes, Colors, CategoryColors } = composeStories(stories)

// Lucide passes the colour to the svg as its stroke.
function strokeOf(testID: string) {
  return screen.getAllByTestId(testID, { includeHiddenElements: true })[0].props.stroke
}

describe('Icon', () => {
  it('draws a Lucide icon in textPrimary, 20 dp, with a 1.5 line by default', async () => {
    await render(
      <Icon
        testID='icon'
        icon={Plus}
      />
    )

    const svg = screen.getAllByTestId('icon', { includeHiddenElements: true })[0]
    expect(svg.props.stroke).toBe(light.colors.textPrimary)
    expect(svg.props.width).toBe(20)
    expect(svg.props.height).toBe(20)
    expect(svg.props.strokeWidth).toBe(1.5)
  })

  it('colours the icon with a theme colour by name', async () => {
    await render(
      <Icon
        testID='icon'
        icon={Plus}
        color='warningIcon'
      />
    )

    expect(strokeOf('icon')).toBe(light.colors.warningIcon)
  })

  it('colours the icon with a function of the theme', async () => {
    await render(
      <Icon
        testID='icon'
        icon={Plus}
        color={(theme) => categoryColors(theme, 'food').icon}
      />
    )

    expect(strokeOf('icon')).toBe(light.categories[0].icon)
  })

  it('takes a size and a line width', async () => {
    await render(
      <Icon
        testID='icon'
        icon={Plus}
        size={16}
        strokeWidth={2}
      />
    )

    const svg = screen.getAllByTestId('icon', { includeHiddenElements: true })[0]
    expect(svg.props.width).toBe(16)
    expect(svg.props.strokeWidth).toBe(2)
  })

  it('is hidden from TalkBack unless it has a label', async () => {
    await render(
      <>
        <Icon
          testID='decorative'
          icon={Plus}
        />
        <Icon
          testID='labelled'
          icon={Plus}
          accessibilityLabel='Add expense'
        />
      </>
    )

    expect(screen.getAllByTestId('decorative', { includeHiddenElements: true })[0].props.accessible).toBe(false)
    expect(screen.getByRole('image', { name: 'Add expense' })).toBeTruthy()
  })

  it.each([
    ['Playground', Playground],
    ['Sizes', Sizes],
    ['Colors', Colors],
    ['CategoryColors', CategoryColors],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
