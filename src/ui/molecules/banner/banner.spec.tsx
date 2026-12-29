import { queryIcon } from '@/test-utils/host-queries'
import { dark } from '@/theme/dark'
import { extraDark } from '@/theme/extra-dark'
import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { ChevronRight, CircleAlert, MessageSquareText } from 'lucide-react-native'
import { Platform, processColor, StyleSheet } from 'react-native'
import { Banner } from './banner'
import * as stories from './banner.stories'
import { bannerRippleProps, type BannerTone } from './banner.styles'

const { Playground, Tones, Ends, Pressed } = composeStories(stories)

function style(testID: string) {
  return StyleSheet.flatten(screen.getByTestId(testID, { includeHiddenElements: true }).props.style)
}

// The specs run as iOS, where a Pressable drops its ripple config. On Android it draws the ripple as the
// native background of its view.
function onAndroid() {
  jest.replaceProperty(Platform, 'OS', 'android')
}

// The Pressable that takes the touch, on Android: the views that draw a ripple.
function ripplePressables() {
  return screen.container.queryAll((node) => node.props.nativeBackgroundAndroid !== undefined)
}

// A finger down on a Pressable: the responder grant that starts its pressed state.
async function pressIn(element: ReturnType<typeof screen.getByRole>) {
  await fireEvent(element, 'responderGrant', {
    persist: () => {},
    nativeEvent: {
      timestamp: Date.now(),
      touches: [],
      changedTouches: [],
      pageX: 0,
      pageY: 0,
      locationX: 0,
      locationY: 0,
    },
  })
}

function textStyle(text: string) {
  return StyleSheet.flatten(screen.getByText(text, { includeHiddenElements: true }).props.style)
}

describe('Banner', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it.each([
    [undefined, '3 messages read on-device, Review before they join your ledger'],
    [0, '3 messages read on-device, Review before they join your ledger'],
    [1, '3 messages read on-device, Review before they join your ledger, 1 more notice'],
    [2, '3 messages read on-device, Review before they join your ledger, 2 more notices'],
  ])('has TalkBack say how many more notices there are: %s', async (moreNotices, name) => {
    await render(<Playground moreNotices={moreNotices} />)

    expect(screen.getByRole('button', { name })).toBeTruthy()
  })

  it('has no comma after a text that ends in a full stop', async () => {
    await render(
      <Playground
        text='Share it again to add it.'
        onPress={jest.fn()}
        actionLabel='Close'
        moreNotices={1}
      />
    )

    const name = '3 messages read on-device, Share it again to add it. Close, 1 more notice'
    expect(screen.getByRole('button', { name })).toBeTruthy()
  })

  it('draws info on surfaceSelected with a brandEdge border, a brandLink icon and chevron', async () => {
    await render(
      <Banner
        testID='banner'
        icon={MessageSquareText}
        title='3 messages read on-device'
        text='Review before they join your ledger'
        onPress={jest.fn()}
      />
    )

    expect(style('banner')).toMatchObject({
      backgroundColor: light.colors.surfaceSelected,
      borderColor: light.colors.brandEdge,
      borderRadius: light.radius.md,
      overflow: 'hidden',
    })
    expect(screen.getAllByTestId('banner-icon', { includeHiddenElements: true })[0].props.stroke).toBe(
      light.colors.brandLink
    )
    expect(screen.getAllByTestId('banner-chevron', { includeHiddenElements: true })[0].props.stroke).toBe(
      light.colors.brandLink
    )
    expect(textStyle('3 messages read on-device')).toMatchObject({
      fontSize: typography.body.fontSize,
      fontFamily: light.fonts.body[500],
      color: light.colors.textPrimary,
    })
    expect(textStyle('Review before they join your ledger')).toMatchObject({
      fontSize: typography.meta.fontSize,
      color: light.colors.textMuted,
    })
  })

  it('draws danger on dangerFill with every text in dangerText and the action at the end', async () => {
    await render(
      <Banner
        testID='banner'
        tone='danger'
        icon={CircleAlert}
        title='August’s budget is used up'
        text='₹4,300 over, with 13 days left'
        actionLabel='Adjust'
        onPress={jest.fn()}
      />
    )

    expect(style('banner')).toMatchObject({
      backgroundColor: light.colors.dangerFill,
      borderColor: light.colors.dangerEdge,
    })
    expect(screen.getAllByTestId('banner-icon', { includeHiddenElements: true })[0].props.stroke).toBe(
      light.colors.dangerIcon
    )
    expect(textStyle('August’s budget is used up').color).toBe(light.colors.dangerText)
    expect(textStyle('₹4,300 over, with 13 days left').color).toBe(light.colors.dangerText)
    expect(textStyle('Adjust')).toMatchObject({
      fontSize: typography.caption.fontSize,
      fontFamily: light.fonts.body[600],
      color: light.colors.dangerText,
    })
    expect(queryIcon(ChevronRight)).toBeNull()
  })

  it('is one button for TalkBack that reads the title, text and action', async () => {
    const onPress = jest.fn()
    await render(
      <Banner
        tone='danger'
        icon={CircleAlert}
        title='August’s budget is used up'
        text='₹4,300 over, with 13 days left'
        actionLabel='Adjust'
        onPress={onPress}
      />
    )

    await fireEvent.press(
      screen.getByRole('button', { name: 'August’s budget is used up, ₹4,300 over, with 13 days left, Adjust' })
    )

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('is not a button and has no chevron or action without onPress', async () => {
    await render(
      <Banner
        icon={MessageSquareText}
        title='3 messages read on-device'
        actionLabel='Review'
      />
    )

    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByText('Review', { includeHiddenElements: true })).toBeNull()
    expect(queryIcon(ChevronRight)).toBeNull()
    expect(screen.getByLabelText('3 messages read on-device')).toBeTruthy()
  })

  it.each<[BannerTone, keyof typeof light.colors]>([
    ['info', 'brandEdge'],
    ['danger', 'dangerEdge'],
  ])('%s: pressed, it shows the Android ripple in %s, clipped to the corners', async (tone, edge) => {
    onAndroid()
    await render(
      <Banner
        testID='banner'
        tone={tone}
        icon={MessageSquareText}
        title='3 messages read on-device'
        onPress={jest.fn()}
      />
    )

    expect(ripplePressables()[0].props.nativeBackgroundAndroid).toEqual({
      type: 'RippleAndroid',
      color: processColor(light.colors[edge]),
      borderless: false,
      rippleRadius: undefined,
      // React Native 0.88 sends the ripple's alpha too: null when android_ripple gives none.
      alpha: null,
    })
    // The frame around the Pressable has the corners and clips the ripple to them.
    expect(style('banner')).toMatchObject({ borderRadius: light.radius.md, overflow: 'hidden' })
  })

  it.each([
    ['Light', light],
    ['Dark', dark],
    ['Extra dark', extraDark],
  ])('takes the ripple colour from the %s theme', (_, theme) => {
    expect(bannerRippleProps('info')(theme).android_ripple.color).toBe(theme.colors.brandEdge)
    expect(bannerRippleProps('danger')(theme).android_ripple.color).toBe(theme.colors.dangerEdge)
  })

  it('keeps its fill and does not fade when pressed', async () => {
    await render(
      <Banner
        testID='banner'
        tone='danger'
        icon={CircleAlert}
        title='August’s budget is used up'
        onPress={jest.fn()}
      />
    )

    // The Pressable's style is not a function of the pressed state, so pressing changes no style.
    const unpressedStyle = screen.getByRole('button').props.style
    await pressIn(screen.getByRole('button'))
    const pressableStyle = screen.getByRole('button').props.style
    expect(pressableStyle).toEqual(unpressedStyle)
    expect(StyleSheet.flatten(pressableStyle).opacity).toBeUndefined()
    expect(StyleSheet.flatten(pressableStyle).backgroundColor).toBeUndefined()
    expect(style('banner').opacity).toBeUndefined()
    expect(style('banner').backgroundColor).toBe(light.colors.dangerFill)
  })

  it('has no ripple without onPress', async () => {
    onAndroid()
    await render(
      <Banner
        icon={MessageSquareText}
        title='3 messages read on-device'
      />
    )

    expect(screen.queryByRole('button')).toBeNull()
    expect(ripplePressables()).toHaveLength(0)
  })

  it.each([
    ['Playground', Playground],
    ['Tones', Tones],
    ['Ends', Ends],
    ['Pressed', Pressed],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
