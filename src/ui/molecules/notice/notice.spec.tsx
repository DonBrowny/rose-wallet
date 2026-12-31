import { light } from '@/theme/light'
import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import * as stories from './notice.stories'

const { Playground, OneAction, Narrow } = composeStories(stories)

describe('Notice', () => {
  it('draws a secondary button, then a ghost one, and calls the handler of each', async () => {
    const scan = jest.fn()
    const later = jest.fn()
    await render(
      <Playground
        actions={[
          { label: 'Scan SMS', onPress: scan, testID: 'scan' },
          { label: 'Not now', onPress: later, testID: 'later' },
        ]}
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('scan').props.style).borderColor).toBe(
      light.colors.actionSecondaryBorder
    )
    expect(StyleSheet.flatten(screen.getByTestId('later').props.style).borderColor).not.toBe(
      light.colors.actionSecondaryBorder
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Scan SMS' }))
    expect(scan).toHaveBeenCalledTimes(1)
    await fireEvent.press(screen.getByRole('button', { name: 'Not now' }))
    expect(later).toHaveBeenCalledTimes(1)
  })

  it('has one action when given one', async () => {
    await render(<OneAction />)

    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Open Android settings' })).toBeTruthy()
  })

  it('has TalkBack read the title and the text as one, then the actions, then how many more notices there are', async () => {
    const { rerender } = await render(<Playground />)
    const names = () => talkBackStops(screen.container).map(({ name }) => name)

    expect(names()).toEqual([
      'Last scan was 5 days ago, Spends in your bank messages since then aren’t counted yet.',
      'Scan SMS',
      'Not now',
    ])

    await rerender(<Playground moreNotices={1} />)
    expect(names()[0]).toBe(
      'Last scan was 5 days ago, Spends in your bank messages since then aren’t counted yet. 1 more notice'
    )
  })

  it('lets the actions wrap', async () => {
    await render(<Narrow />)

    expect(screen.getAllByRole('button', { name: 'Scan SMS' })).toHaveLength(2)
  })
})
