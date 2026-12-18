import { light } from '@/theme/light'
import { typography, type TypeToken } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet, Text as RNText } from 'react-native'
import { Text } from './text'
import * as stories from './text.stories'

const { TypeScale, Tones, Weights, Paragraph, TabularDigits, DisplayClipping, TapThrough, Nested, Playground } =
  composeStories(stories)

// The Jest setup registers the themes; the first, light, is the active one.
const theme = light

function styleOf(text: string) {
  return StyleSheet.flatten(screen.getByText(text).props.style)
}

describe('Text', () => {
  it('draws body text by default, in the theme body font and the primary text colour', async () => {
    await render(<Text>Blue Tokai Coffee</Text>)

    expect(styleOf('Blue Tokai Coffee')).toMatchObject({
      fontFamily: 'Inter_400Regular',
      fontSize: typography.body.fontSize,
      lineHeight: typography.body.lineHeight,
      color: theme.colors.textPrimary,
    })
  })

  it.each(Object.keys(typography) as TypeToken[])('draws %s at its size, line height and spacing', async (variant) => {
    await render(<Text variant={variant}>Sample</Text>)

    const token = typography[variant]
    expect(styleOf('Sample')).toMatchObject({
      fontSize: token.fontSize,
      lineHeight: token.lineHeight,
      letterSpacing: token.letterSpacing,
    })
  })

  it('draws each token in its font slot and its own weight', async () => {
    await render(
      <>
        <Text variant='headingMd'>Display</Text>
        <Text variant='title'>Title</Text>
        <Text variant='caption'>Caption</Text>
        <Text variant='mono'>Mono</Text>
      </>
    )

    expect(styleOf('Display').fontFamily).toBe(theme.fonts.display[500])
    expect(styleOf('Title').fontFamily).toBe(theme.fonts.body[500])
    expect(styleOf('Caption').fontFamily).toBe(theme.fonts.body[theme.fonts.bodyWeight])
    expect(styleOf('Mono').fontFamily).toBe(theme.fonts.mono)
  })

  it('maps weight to the embedded font of that weight', async () => {
    await render(
      <>
        <Text weight='regular'>Regular</Text>
        <Text weight='medium'>Medium</Text>
        <Text weight='semibold'>Semibold</Text>
        <Text
          variant='headingSm'
          weight='regular'
        >
          Display regular
        </Text>
        <Text
          variant='headingSm'
          weight='semibold'
        >
          Display semibold
        </Text>
      </>
    )

    expect(styleOf('Regular').fontFamily).toBe('Inter_400Regular')
    expect(styleOf('Medium').fontFamily).toBe('Inter_500Medium')
    expect(styleOf('Semibold').fontFamily).toBe('Inter_600SemiBold')
    // The display fonts are embedded at 500 and 600 only.
    expect(styleOf('Display regular').fontFamily).toBe(theme.fonts.display[500])
    expect(styleOf('Display semibold').fontFamily).toBe(theme.fonts.display[600])
  })

  it.each([
    ['primary', theme.colors.textPrimary],
    ['secondary', theme.colors.textSecondary],
    ['muted', theme.colors.textMuted],
    ['subtle', theme.colors.textSubtle],
    ['brand', theme.colors.brandLink],
    ['positive', theme.colors.positiveText],
    ['warning', theme.colors.warningText],
    ['danger', theme.colors.dangerText],
  ] as const)('colours the %s tone with its token', async (tone, color) => {
    await render(<Text tone={tone}>Toned</Text>)

    expect(styleOf('Toned').color).toBe(color)
  })

  it.each<TypeToken>(['label', 'amountLg'])('passes a ref to the text itself, for %s', async (variant) => {
    const ref = { current: null as RNText | null }
    await render(
      <Text
        ref={ref}
        variant={variant}
      >
        ₹1,20,000
      </Text>
    )

    expect(ref.current).not.toBeNull()
    expect(typeof ref.current?.measure).toBe('function')
  })

  it('upper-cases the label token', async () => {
    await render(<Text variant='label'>Top categories</Text>)

    expect(styleOf('Top categories').textTransform).toBe('uppercase')
  })

  it('sets a paragraph line height of 1.55 times the font size', async () => {
    await render(
      <Text
        variant='caption'
        paragraph
      >
        Several lines
      </Text>
    )

    // A 13 px caption is about 20 high.
    expect(styleOf('Several lines').lineHeight).toBe(20)
  })

  it('uses tabular digits on amounts, and elsewhere only when asked', async () => {
    await render(
      <>
        <Text variant='amountXl'>₹38,420</Text>
        <Text variant='headingSm'>₹2,140</Text>
        <Text
          variant='body'
          tabular
        >
          ₹480
        </Text>
      </>
    )

    expect(styleOf('₹38,420').fontVariant).toEqual(['tabular-nums'])
    expect(styleOf('₹2,140').fontVariant).toEqual([])
    expect(styleOf('₹480').fontVariant).toEqual(['tabular-nums'])
  })

  it('applies align and a caller style after its own', async () => {
    await render(
      <Text
        align='center'
        style={{ marginTop: 4 }}
      >
        Centred
      </Text>
    )

    expect(styleOf('Centred')).toMatchObject({ textAlign: 'center', marginTop: 4 })
  })

  it('lets a component colour its text from its own stylesheet', async () => {
    await render(<Text style={{ color: theme.colors.actionPrimaryFg }}>Save expense</Text>)

    expect(styleOf('Save expense').color).toBe(theme.colors.actionPrimaryFg)
  })

  describe('display text on Android', () => {
    it('gives display text room against clipping, in a frame that gives the room back and ignores touches', async () => {
      await render(<Text variant='amountLg'>₹38,420</Text>)

      const text = screen.getByText('₹38,420')
      expect(StyleSheet.flatten(text.props.style)).toMatchObject({ paddingVertical: 8 })
      expect(StyleSheet.flatten(text.props.style).marginVertical).toBeUndefined()

      const frame = screen.toJSON() as { type: string; props: { pointerEvents?: string; style: unknown } }
      expect(frame.type).toBe('View')
      expect(frame.props.pointerEvents).toBe('none')
      expect(StyleSheet.flatten(frame.props.style as never)).toMatchObject({ marginVertical: -8 })
    })

    it('does not pad body text', async () => {
      await render(<Text variant='title'>Title</Text>)

      expect(StyleSheet.flatten(screen.getByText('Title').props.style).paddingVertical).toBeUndefined()
      expect((screen.toJSON() as { type: string }).type).toBe('Text')
    })

    it('keeps pressable display text tappable, padding included', async () => {
      const onPress = jest.fn()
      await render(
        <Text
          variant='headingMd'
          onPress={onPress}
        >
          See all
        </Text>
      )

      expect(styleOf('See all')).toMatchObject({ paddingVertical: 8, marginVertical: -8 })
      expect((screen.toJSON() as { type: string }).type).toBe('Text')

      await fireEvent.press(screen.getByText('See all'))
      expect(onPress).toHaveBeenCalledTimes(1)
    })

    it('treats a Text inside a Text as a span, without padding or frame', async () => {
      await render(
        <Text variant='amountLg'>
          <Text
            variant='headingMd'
            tone='muted'
          >
            ₹
          </Text>
          38,420
        </Text>
      )

      const span = styleOf('₹')
      expect(span).toMatchObject({ fontSize: typography.headingMd.fontSize, color: theme.colors.textMuted })
      expect(span.paddingVertical).toBeUndefined()
      expect(span.marginVertical).toBeUndefined()
    })
  })

  describe('stories', () => {
    it.each([
      ['TypeScale', TypeScale],
      ['Tones', Tones],
      ['Weights', Weights],
      ['Paragraph', Paragraph],
      ['TabularDigits', TabularDigits],
      ['DisplayClipping', DisplayClipping],
      ['Nested', Nested],
      ['Playground', Playground],
    ])('renders %s', async (_, Story) => {
      await render(<Story />)

      expect(screen.toJSON()).toBeTruthy()
    })

    it('shows every display token in the clipping story', async () => {
      await render(<DisplayClipping />)

      const displayTokens = (Object.keys(typography) as TypeToken[]).filter(
        (token) => typography[token].font === 'display'
      )
      expect(screen.getAllByText('₹38,420')).toHaveLength(displayTokens.length)
      expect(screen.getAllByText('Ågjpqy,')).toHaveLength(displayTokens.length)
    })

    it('counts taps on the targets beside the padded text', async () => {
      await render(<TapThrough />)

      await fireEvent.press(screen.getByText('Above the heading · 0 taps'))

      expect(screen.getByText('Above the heading · 1 taps')).toBeTruthy()
    })
  })
})
