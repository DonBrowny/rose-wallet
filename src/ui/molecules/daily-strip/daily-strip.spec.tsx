import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import * as stories from './daily-strip.stories'

const { Playground, OverDaily, NothingYet, LastDay, LargeAmounts } = composeStories(stories)

function color(text: string) {
  return StyleSheet.flatten(screen.getByText(text).props.style).color
}

describe('DailyStrip', () => {
  it('shows safe to spend with the days left, and today within it', async () => {
    await render(<Playground />)
    expect(screen.getByText('₹1,541')).toBeTruthy()
    expect(screen.getByText('14 days left')).toBeTruthy()
    expect(screen.getByText('₹745')).toBeTruthy()
    expect(color('within daily')).toBe(light.colors.textSubtle)
  })

  it('warns when today is over the daily amount', async () => {
    await render(<OverDaily />)
    expect(color('over daily')).toBe(light.colors.warningText)
  })

  it('says when nothing is spent yet', async () => {
    await render(<NothingYet />)
    expect(screen.getByText('nothing yet')).toBeTruthy()
  })

  it('counts one day on the last day', async () => {
    await render(<LastDay />)
    expect(screen.getByText('1 day left')).toBeTruthy()
  })

  it('groups large amounts the Indian way', async () => {
    await render(<LargeAmounts />)
    expect(screen.getByText('₹12,34,567')).toBeTruthy()
  })
})
