import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import { MessageToken } from './message-token'
import * as stories from './message-token.stories'
import { messageItems, tagMessage } from './message-token.styles'

const { Playground, Messages, Template, LongWords } = composeStories(stories)

const colors = light.colors
const BODY = 'HDFC Bank: Rs.480.00 debited from a/c XX4412 to BLUE TOKAI. Ref 55210934'

function styleOf(element: { props: { style?: StyleProp<ViewStyle & TextStyle> } }) {
  return StyleSheet.flatten(element.props.style) ?? {}
}

describe('tagMessage', () => {
  it('tags the first place each value appears', () => {
    expect(tagMessage(BODY, { amount: '480.00', merchant: 'BLUE TOKAI' })).toEqual([
      { text: 'HDFC Bank: Rs.' },
      { text: '480.00', tag: 'amount' },
      { text: ' debited from a/c XX4412 to ' },
      { text: 'BLUE TOKAI', tag: 'merchant' },
      { text: '. Ref 55210934' },
    ])
  })

  it('orders the parts as the message does, whatever order the values come in', () => {
    const parts = tagMessage('at SWIGGY for Rs 99', { amount: '99', merchant: 'SWIGGY' })

    expect(parts.map((part) => part.tag)).toEqual([undefined, 'merchant', undefined, 'amount'])
  })

  it('leaves a value untagged when it is missing or overlaps one tagged before it', () => {
    expect(tagMessage('Rs 50 at SHOP', { amount: '75' })).toEqual([{ text: 'Rs 50 at SHOP' }])
    expect(tagMessage('Rs 50 at SHOP', { amount: '50 at', merchant: 'at SHOP' })).toEqual([
      { text: 'Rs ' },
      { text: '50 at', tag: 'amount' },
      { text: ' SHOP' },
    ])
  })

  it('tags a value at either end of the message', () => {
    expect(tagMessage('480.00 to BLUE', { amount: '480.00', merchant: 'BLUE' })).toEqual([
      { text: '480.00', tag: 'amount' },
      { text: ' to ' },
      { text: 'BLUE', tag: 'merchant' },
    ])
  })
})

describe('messageItems', () => {
  it('splits words at spaces and keeps a tagged part and the text touching it in one word', () => {
    const items = messageItems(tagMessage('Rs.480.00 to BLUE TOKAI.', { amount: '480.00', merchant: 'BLUE TOKAI' }))

    expect(items).toEqual([
      { kind: 'word', runs: [{ text: 'Rs.' }, { text: '480.00', tag: 'amount' }] },
      { kind: 'word', runs: [{ text: 'to' }] },
      { kind: 'word', runs: [{ text: 'BLUE TOKAI', tag: 'merchant' }, { text: '.' }] },
    ])
  })

  it('turns each new line into a line break', () => {
    expect(messageItems([{ text: 'one\ntwo\n\nthree' }])).toEqual([
      { kind: 'word', runs: [{ text: 'one' }] },
      { kind: 'break' },
      { kind: 'word', runs: [{ text: 'two' }] },
      { kind: 'break' },
      { kind: 'break' },
      { kind: 'word', runs: [{ text: 'three' }] },
    ])
  })

  it('draws nothing for an empty message', () => {
    expect(messageItems([])).toEqual([])
    expect(messageItems([{ text: '  ' }])).toEqual([])
  })
})

describe('MessageToken', () => {
  async function renderMessage(well?: boolean) {
    await render(
      <MessageToken
        testID='sms'
        parts={tagMessage(BODY, { amount: '480.00', merchant: 'BLUE TOKAI' })}
        well={well}
      />
    )
  }

  it('reads the whole message for TalkBack as one', async () => {
    await renderMessage()

    expect(screen.getByLabelText(BODY)).toBeTruthy()
  })

  it('draws the message in a surfaceInset well by default', async () => {
    await renderMessage()

    expect(styleOf(screen.getByTestId('sms'))).toMatchObject({
      flexWrap: 'wrap',
      borderRadius: light.radius.md,
      backgroundColor: colors.surfaceInset,
    })
  })

  it('draws no well when told not to', async () => {
    await renderMessage(false)

    expect(styleOf(screen.getByTestId('sms')).backgroundColor).toBeUndefined()
  })

  it('draws the words in mono, textSubtle', async () => {
    await renderMessage()

    expect(styleOf(screen.getByText('debited'))).toMatchObject({
      fontFamily: light.fonts.mono,
      fontSize: typography.mono.fontSize,
      color: colors.textSubtle,
    })
  })

  it.each([
    ['amount', '480.00'],
    ['merchant', 'BLUE TOKAI'],
  ])('highlights the %s on surfaceSelected in brandOnSelected', async (tag, text) => {
    await renderMessage()

    expect(styleOf(screen.getByTestId(`sms-${tag}`))).toMatchObject({
      backgroundColor: colors.surfaceSelected,
      borderRadius: light.radius.sm,
    })
    expect(styleOf(screen.getByText(text))).toMatchObject({
      fontFamily: light.fonts.mono,
      color: colors.brandOnSelected,
    })
  })

  it('draws the slots of a template with an edge, and "any value" without a fill', async () => {
    await render(<Template testID='sms' />)

    expect(styleOf(screen.getByTestId('sms-amount'))).toMatchObject({
      borderWidth: 1,
      borderColor: colors.brandEdge,
      backgroundColor: colors.surfaceSelected,
    })
    const [any] = screen.getAllByTestId('sms-any')
    expect(styleOf(any)).toMatchObject({ borderWidth: 1, borderColor: colors.lineStrong })
    expect(styleOf(any).backgroundColor).toBeUndefined()
    expect(styleOf(screen.getAllByText('any value')[0]).color).toBe(colors.textSubtle)
  })

  it('keeps a word wider than the message inside it', async () => {
    await render(<LongWords testID='sms' />)

    expect(styleOf(screen.getByTestId('sms-merchant')).flexShrink).toBe(1)
    expect(styleOf(screen.getByText(/^https:/)).flexShrink).toBe(1)
  })

  it.each([
    ['Playground', Playground],
    ['Messages', Messages],
    ['Template', Template],
    ['LongWords', LongWords],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
