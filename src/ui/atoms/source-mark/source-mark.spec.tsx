import { getIcon } from '@/test-utils/host-queries'
import { SOURCES, type SourceKey } from '@/theme/expense-tokens'
import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { SourceMark } from './source-mark'
import * as stories from './source-mark.stories'

const { Playground, Sources, WithDate } = composeStories(stories)

const sources: SourceKey[] = ['sms', 'manual', 'statement', 'screenshot']

describe('SourceMark', () => {
  it.each(sources)('draws the %s icon and name', async (source) => {
    await render(
      <SourceMark
        testID='mark'
        source={source}
      />
    )

    expect(screen.getByText(SOURCES[source].label)).toBeTruthy()
    expect(getIcon(SOURCES[source].icon)).toBeTruthy()
  })

  it('draws a 12 dp icon in iconSubtle and the label in meta, textSubtle', async () => {
    await render(
      <SourceMark
        testID='mark'
        source='sms'
      />
    )

    const icon = screen.getAllByTestId('mark-icon', { includeHiddenElements: true })[0]
    expect(icon.props.stroke).toBe(light.colors.iconSubtle)
    expect(icon.props.width).toBe(12)
    expect(StyleSheet.flatten(screen.getByText('Read from SMS').props.style)).toMatchObject({
      fontSize: typography.meta.fontSize,
      color: light.colors.textSubtle,
    })
  })

  it('draws a label of its own and reads the source before it', async () => {
    await render(
      <SourceMark
        testID='mark'
        source='statement'
        label='14 Aug'
      />
    )

    expect(screen.getByText('14 Aug')).toBeTruthy()
    expect(screen.queryByText('Read from statement')).toBeNull()
    expect(screen.getByLabelText('Read from statement, 14 Aug')).toBeTruthy()
  })

  it.each([
    ['Playground', Playground],
    ['Sources', Sources],
    ['WithDate', WithDate],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
