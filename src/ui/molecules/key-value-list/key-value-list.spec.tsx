import { queryAllByHostType } from '@/test-utils/host-queries'
import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { KeyValueList } from './key-value-list'
import * as stories from './key-value-list.stories'

const { Playground, Lengths } = composeStories(stories)

const items = [
  { label: 'Category', value: 'Food & dining' },
  { label: 'Source', value: 'Read from SMS' },
  { label: 'Account', value: 'HDFC · XX4412' },
]

describe('KeyValueList', () => {
  it('reads each row as one item', async () => {
    await render(<KeyValueList items={items} />)

    expect(screen.getByLabelText('Category, Food & dining')).toBeTruthy()
    expect(screen.getByLabelText('Source, Read from SMS')).toBeTruthy()
    expect(screen.getByLabelText('Account, HDFC · XX4412')).toBeTruthy()
  })

  it('draws the key as a caption in textSubtle and the value in body, textSecondary, on the right', async () => {
    await render(<KeyValueList items={items} />)

    expect(StyleSheet.flatten(screen.getByText('Category', { includeHiddenElements: true }).props.style)).toMatchObject(
      {
        fontSize: typography.caption.fontSize,
        color: light.colors.textSubtle,
      }
    )
    expect(
      StyleSheet.flatten(screen.getByText('Food & dining', { includeHiddenElements: true }).props.style)
    ).toMatchObject({
      fontSize: typography.body.fontSize,
      color: light.colors.textSecondary,
      textAlign: 'right',
    })
  })

  it('gives the value the rest of the row, so a value that fits is never wrapped', async () => {
    await render(<KeyValueList items={items} />)

    // Sized to its text, the value's box can be rounded a pixel short of the text on Android
    // (seen at 360 dp in dark), which wraps the last word onto a line the row does not show.
    expect(
      StyleSheet.flatten(screen.getByText('Food & dining', { includeHiddenElements: true }).props.style)
    ).toMatchObject({ flexGrow: 1, flexShrink: 1, flexBasis: 0 })
  })

  it('sits in a surface1 card with a lineDefault edge', async () => {
    await render(
      <KeyValueList
        testID='list'
        items={items}
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('list').props.style)).toMatchObject({
      backgroundColor: light.colors.surface1,
      borderColor: light.colors.lineDefault,
      borderRadius: light.radius.md,
    })
  })

  it('draws a rule between rows, not after the last', async () => {
    await render(<KeyValueList items={items} />)

    // A Divider is a View drawn as a 1 px lineSubtle rule.
    const rules = queryAllByHostType('View').filter((view) => {
      const style = StyleSheet.flatten(view.props.style)
      return style?.height === 1 && style.backgroundColor === light.colors.lineSubtle
    })
    expect(rules).toHaveLength(items.length - 1)
  })

  it('pads each row 13 by 15', async () => {
    await render(
      <KeyValueList
        testID='list'
        items={items}
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('list-0').props.style)).toMatchObject({
      paddingVertical: 13,
      paddingHorizontal: 15,
    })
  })

  it.each([
    ['Playground', Playground],
    ['Lengths', Lengths],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
