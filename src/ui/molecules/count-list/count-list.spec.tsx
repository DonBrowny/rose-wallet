import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { CountList } from './count-list'
import * as stories from './count-list.stories'

const { Playground, Variants } = composeStories(stories)

describe('CountList', () => {
  it('reads each row as one item and colours the count by its tone', async () => {
    await render(
      <CountList
        rows={[
          { label: 'New', value: 1204, tone: 'brand' },
          { label: 'Already in Rose', value: 10, tone: 'neutral' },
          { label: 'To review', value: 2, tone: 'warning' },
        ]}
      />
    )

    expect(screen.getByLabelText('New, 1204')).toBeTruthy()
    const style = (text: string) =>
      StyleSheet.flatten(screen.getByText(text, { includeHiddenElements: true }).props.style)
    expect(style('1,204')).toMatchObject({
      color: light.colors.brandOnSelected,
      fontSize: typography.headingSm.fontSize,
    })
    expect(style('10').color).toBe(light.colors.textPrimary)
    expect(style('2').color).toBe(light.colors.warningText)
  })

  it.each([
    ['Playground', Playground],
    ['Variants', Variants],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)
    expect(screen.toJSON()).toBeTruthy()
  })
})
