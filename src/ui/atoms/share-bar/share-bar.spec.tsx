import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ShareBar } from './share-bar'
import * as stories from './share-bar.stories'
import { shareWidths } from './share-bar.styles'

const { Playground, Splits } = composeStories(stories)

function styleOf(testID: string) {
  return StyleSheet.flatten(screen.getByTestId(testID, { includeHiddenElements: true }).props.style)
}

describe('ShareBar', () => {
  it('draws a 6 dp lineSubtle track with a part per category in its colour', async () => {
    await render(
      <ShareBar
        testID='share'
        parts={[
          { slot: 7, value: 3 },
          { slot: 1, value: 1 },
        ]}
      />
    )

    expect(styleOf('share')).toMatchObject({
      height: 6,
      borderRadius: light.radius.chip,
      backgroundColor: light.colors.lineSubtle,
    })
    expect(styleOf('share-part-0')).toMatchObject({ width: '75%', backgroundColor: light.categories[7].icon })
    expect(styleOf('share-part-1')).toMatchObject({ width: '25%', backgroundColor: light.categories[1].icon })
  })

  it('draws a part with no slot in the neutral colour', async () => {
    await render(
      <ShareBar
        testID='share'
        parts={[{ slot: null, value: 1 }]}
      />
    )

    expect(styleOf('share-part-0').backgroundColor).toBe(light.categoryNeutral.border)
  })

  it('draws the 8 dp bar', async () => {
    await render(
      <ShareBar
        testID='share'
        parts={[]}
        height={8}
      />
    )

    expect(styleOf('share').height).toBe(8)
  })

  it('leaves out parts at zero', async () => {
    await render(
      <ShareBar
        testID='share'
        parts={[
          { slot: 0, value: 0 },
          { slot: 1, value: 2 },
        ]}
      />
    )

    expect(screen.queryByTestId('share-part-0', { includeHiddenElements: true })).toBeNull()
    expect(styleOf('share-part-1').width).toBe('100%')
  })

  describe('shareWidths', () => {
    it('measures the parts against their sum', () => {
      expect(
        shareWidths([
          { slot: 0, value: 1 },
          { slot: 1, value: 3 },
        ])
      ).toEqual([25, 75])
    })

    it('measures the parts against a larger total, leaving the rest of the track empty', () => {
      expect(shareWidths([{ slot: 0, value: 20 }], 80)).toEqual([25])
    })

    it('never fills past the end when the total is smaller than the sum', () => {
      expect(
        shareWidths(
          [
            { slot: 0, value: 1 },
            { slot: 1, value: 1 },
          ],
          1
        )
      ).toEqual([50, 50])
    })

    it('counts negative parts as zero, and draws nothing for an empty split', () => {
      expect(
        shareWidths([
          { slot: 0, value: -5 },
          { slot: 1, value: 5 },
        ])
      ).toEqual([0, 100])
      expect(shareWidths([{ slot: 0, value: 0 }])).toEqual([0])
      expect(shareWidths([])).toEqual([])
    })
  })

  it('is hidden from TalkBack without a label, and an image with one', async () => {
    const parts = [{ slot: 0, value: 1 }]
    await render(
      <ShareBar
        testID='share'
        parts={parts}
      />
    )
    expect(screen.queryByTestId('share')).toBeNull()

    await render(
      <ShareBar
        parts={parts}
        accessibilityLabel='Spending by category'
      />
    )
    expect(screen.getByRole('image', { name: 'Spending by category' })).toBeTruthy()
  })

  it.each([
    ['Playground', Playground],
    ['Splits', Splits],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
