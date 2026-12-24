import { talkBackStops } from '@/test-utils/talkback'
import { dark } from '@/theme/dark'
import { extraDark } from '@/theme/extra-dark'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet, type ViewStyle } from 'react-native'
import { BANNER_COLORS } from '../banner/banner.styles'
import * as stories from './banner-stack.stories'
import { BEHIND_INSET, BEHIND_PEEK } from './banner-stack.styles'

const { Playground, SmsAndReview, SmsAndOver, ReviewAndOver, One, Narrow } = composeStories(stories)

const hidden = { includeHiddenElements: true }

/** The edges behind the front banner, the nearest first. */
function behind(): ViewStyle[] {
  return screen
    .queryAllByTestId(/^banners-behind-\d$/, hidden)
    .sort((a, b) => a.props.testID.localeCompare(b.props.testID))
    .map(({ props }) => StyleSheet.flatten(props.style))
}

const stops = () => talkBackStops(screen.container).map(({ name }) => name)

describe('BannerStack', () => {
  it('draws only the front banner, and an edge for each of the others in its own colours', async () => {
    await render(<Playground />)

    expect(screen.getByText('Rose isn’t reading your bank SMS')).toBeTruthy()
    expect(screen.queryByText('3 messages read on-device', hidden)).toBeNull()
    expect(screen.queryByText('August’s budget is used up', hidden)).toBeNull()
    expect(behind()).toMatchObject([
      { backgroundColor: light.colors.surfaceSelected, borderColor: light.colors.brandEdge },
      { backgroundColor: light.colors.dangerFill, borderColor: light.colors.dangerEdge },
    ])
  })

  it('shows each edge a little lower and narrower than the one before', async () => {
    await render(<Playground />)

    expect(behind()).toMatchObject([
      { position: 'absolute', left: BEHIND_INSET, right: BEHIND_INSET, bottom: BEHIND_PEEK },
      { position: 'absolute', left: 2 * BEHIND_INSET, right: 2 * BEHIND_INSET, bottom: 0 },
    ])
    expect(StyleSheet.flatten(screen.getByTestId('banners').props.style).paddingBottom).toBe(2 * BEHIND_PEEK)
  })

  it('draws the furthest first, so each lies over the ones behind it', async () => {
    await render(<Playground />)
    const order = screen.getAllByTestId(/^(banners-behind-\d|sms)$/, hidden).map(({ props }) => props.testID)

    expect(order).toEqual(['banners-behind-2', 'banners-behind-1', 'sms'])
  })

  it('tells the edges from the screen in every theme', () => {
    for (const { colors } of [light, dark, extraDark]) {
      for (const { fill, border } of Object.values(BANNER_COLORS)) {
        expect(new Set([colors[border], colors[fill], colors.bgScreen]).size).toBe(3)
      }
    }
  })

  it('is the banner alone when there is one', async () => {
    await render(<One />)

    expect(behind()).toEqual([])
    expect(StyleSheet.flatten(screen.getByTestId('banners').props.style).paddingBottom).toBe(0)
    expect(stops()).toEqual(['August’s budget is used up, ₹4,300 over, with 14 days left, Adjust'])
  })

  it('draws nothing with no banner', async () => {
    await render(<Playground banners={[]} />)

    expect(screen.queryByTestId('banners')).toBeNull()
  })

  it.each([
    ['three', Playground, /^Rose isn’t reading your bank SMS, Expenses you type .* 2 more notices$/, 2],
    ['SMS access and messages', SmsAndReview, /^Rose isn’t reading your bank SMS, .* 1 more notice$/, 1],
    ['SMS access and the budget', SmsAndOver, /^Rose isn’t reading your bank SMS, .* 1 more notice$/, 1],
    [
      'messages and the budget',
      ReviewAndOver,
      /^3 messages read on-device, Review before they join your ledger, 1 more notice$/,
      1,
    ],
    ['360 dp wide', Narrow, /2 more notices$/, 2],
  ])('has TalkBack say how many more there are, and nothing else of them: %s', async (_, Story, label, more) => {
    await render(<Story />)

    expect(stops()[0]).toMatch(label)
    expect(stops().filter((name) => /budget is used up|messages read/.test(name)).length).toBeLessThanOrEqual(1)
    expect(behind()).toHaveLength(more)
    for (const edge of screen.getAllByTestId(/^banners-behind-/, hidden)) {
      expect(edge.props).toMatchObject({ importantForAccessibility: 'no-hide-descendants', pointerEvents: 'none' })
    }
  })
})
