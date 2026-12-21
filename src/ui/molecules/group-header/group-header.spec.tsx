import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { GroupHeader } from './group-header'
import * as stories from './group-header.stories'

const { Playground, OverRows, LongText } = composeStories(stories)

describe('GroupHeader', () => {
  it('is one header for TalkBack: the day and its total', async () => {
    await render(
      <GroupHeader
        title='Today'
        total='₹745'
      />
    )

    expect(screen.getByRole('header', { name: 'Today, ₹745' })).toBeTruthy()
  })

  it('draws the day in the label token and the total in meta, both textSubtle, the total tabular', async () => {
    await render(
      <GroupHeader
        title='Yesterday'
        total='₹2,260'
      />
    )

    expect(
      StyleSheet.flatten(screen.getByText('Yesterday', { includeHiddenElements: true }).props.style)
    ).toMatchObject({
      fontSize: typography.label.fontSize,
      textTransform: 'uppercase',
      color: light.colors.textSubtle,
    })
    expect(StyleSheet.flatten(screen.getByText('₹2,260', { includeHiddenElements: true }).props.style)).toMatchObject({
      fontSize: typography.meta.fontSize,
      color: light.colors.textSubtle,
      fontVariant: ['tabular-nums'],
    })
  })

  it('lines the two up on their baseline, 4 above the first row', async () => {
    await render(
      <GroupHeader
        testID='header'
        title='Today'
        total='₹745'
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('header').props.style)).toMatchObject({
      alignItems: 'baseline',
      justifyContent: 'space-between',
      marginBottom: light.spacing.xxs,
    })
  })

  it.each([
    ['Playground', Playground],
    ['OverRows', OverRows],
    ['LongText', LongText],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })

  it('is its title alone without a total', async () => {
    await render(<GroupHeader title='Messages in this format' />)

    expect(screen.getByRole('header', { name: 'Messages in this format' })).toBeTruthy()
  })
})
