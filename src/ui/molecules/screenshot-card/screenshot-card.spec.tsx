import { COFFEE_SHOT, SMUDGED_SHOT } from '@/gallery/sample-screenshots'
import { talkBackStops } from '@/test-utils/talkback'
import { contrastRatio, parseColor } from '@/test-utils/contrast'
import { light } from '@/theme/light'
import { themes } from '@/theme/themes'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ScreenshotCard } from './screenshot-card'
import * as stories from './screenshot-card.stories'

const { Playground, Forms, States, Narrow, DarkReceipts } = composeStories(stories)
const LABEL = 'Read from this screenshot: Blue Tokai Coffee, ₹480, 28 Dec 2026, 9:12 AM. Kept encrypted on this phone'

const marks = () => ['merchant', 'amount', 'status'].filter((value) => screen.queryByTestId(`shot-mark-${value}`))
const styleOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style)

it('is one stop for TalkBack that says what was read, and no button', async () => {
  await render(<Playground />)
  expect(talkBackStops(screen.container)).toEqual([
    expect.objectContaining({ name: LABEL, role: undefined, isPressable: false }),
  ])
})

it('opens the whole image on a tap, and says so', async () => {
  const onPress = jest.fn()
  await render(<Playground onPress={onPress} />)
  expect(talkBackStops(screen.container)).toEqual([
    expect.objectContaining({ name: LABEL, role: 'button', hint: 'Opens the whole screenshot' }),
  ])
  await fireEvent.press(screen.getByRole('button'))
  expect(onPress).toHaveBeenCalledTimes(1)
})

it('outlines the merchant and the amount in brand, 2 dp wide and with no fill', async () => {
  await render(
    <ScreenshotCard
      {...COFFEE_SHOT}
      testID='shot'
    />
  )
  expect(marks()).toEqual(['merchant', 'amount'])
  expect(styleOf('shot-mark-amount')).toMatchObject({ borderWidth: 2, borderColor: light.colors.brand })
  expect(styleOf('shot-edge-amount')).toMatchObject({ borderWidth: 1, borderColor: light.colors.brandSoft })
  expect(styleOf('shot-mark-amount').backgroundColor).toBeUndefined()
  expect(styleOf('shot-edge-amount').backgroundColor).toBeUndefined()
})

// The light line around the outline is there for the receipts on which brand is not seen.
it.each(
  Object.values(themes).flatMap(({ name, colors }) =>
    [
      ['a white receipt', '#ffffff'],
      ['a near-black one', '#131314'],
      ['the green header of one', '#1f7a48'],
    ].map(([receipt, ground]) => ({ name, colors, receipt, ground }))
  )
)('in $name, one of the two lines of a mark has 3:1 on $receipt', ({ colors, ground }) => {
  const ratio = (color: string) => contrastRatio(parseColor(color), parseColor(ground))
  expect(Math.max(ratio(colors.brand), ratio(colors.brandSoft))).toBeGreaterThanOrEqual(3)
})

it('marks only what was read, and leaves the rest out of the label', async () => {
  await render(
    <ScreenshotCard
      {...SMUDGED_SHOT}
      testID='shot'
    />
  )
  expect(marks()).toEqual(['merchant'])
  expect(screen.getByLabelText('Read from this screenshot: Blue Tokai Coffee, 28 Dec 2026, 9:12 AM')).toBeTruthy()
})

it('draws no mark that lies outside the crop, and says only its heading when nothing was read', async () => {
  await render(
    <ScreenshotCard
      {...COFFEE_SHOT}
      crop={{ x: 0, y: 1000, width: 1080, height: 400 }}
      reading={{}}
      testID='shot'
    />
  )
  expect(marks()).toEqual([])
  expect(screen.getByLabelText('Read from this screenshot')).toBeTruthy()
})

it('shows the crop in the frame, with no tint on the image', async () => {
  await render(
    <ScreenshotCard
      {...COFFEE_SHOT}
      crop={{ x: 270, y: 420, width: 540, height: 420 }}
      testID='shot'
    />
  )
  const image = screen.getByTestId('shot-image')
  expect(styleOf('shot-image')).toMatchObject({ left: '-50%', top: '-100%', width: '200%', height: '400%' })
  expect(image.props.source).toEqual({ uri: COFFEE_SHOT.image.uri })
  expect(image.props.tintColor).toBeUndefined()
})

it.each([
  ['Forms', Forms],
  ['Narrow', Narrow],
  ['States', States],
  ['DarkReceipts', DarkReceipts],
])('renders the %s story', async (_, Story) => {
  await render(<Story />)
  expect(screen.toJSON()).toBeTruthy()
})
