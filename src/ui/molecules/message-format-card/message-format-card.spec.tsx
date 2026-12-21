import { BILL, CARD, CASH, CREDIT, DEBIT, WALLET } from '@/gallery/sample-formats'
import { light } from '@/theme/light'
import { getIcon } from '@/test-utils/host-queries'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { ArrowDownLeft, Banknote, CreditCard, Forward, ReceiptText, Wallet } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import * as stories from './message-format-card.stories'

const { Playground, Statuses, Kinds, Edges } = composeStories(stories)

/** The card's content: its button speaks for it, so TalkBack does not stop there. */
const HIDDEN = { includeHiddenElements: true }

const cardStyle = () => StyleSheet.flatten(screen.getByTestId('format-card', HIDDEN).props.style)

describe('MessageFormatCard', () => {
  it('shows a format that needs review with its latest message, its count and its dates', async () => {
    await render(<Playground testID='format' />)

    expect(screen.getByText('HDFC Bank', HIDDEN)).toBeTruthy()
    expect(screen.getByText('Needs review', HIDDEN)).toBeTruthy()
    expect(screen.getByLabelText(DEBIT.example!, HIDDEN)).toBeTruthy()
    expect(screen.getByText('84 messages · 20 May – 18 Aug', HIDDEN)).toBeTruthy()
    expect(cardStyle().borderColor).toBe(light.colors.lineStrong)
  })

  it.each([
    ['In use', CARD, 'HDFC Bank: Rs Amount spent on Card any value at Merchant on any value Avl bal Rs any value'],
    [
      'Ignored',
      CREDIT,
      'ICICI Bank: Acct any value credited with Rs Amount on any value Info: any value Avl Bal Rs any value',
    ],
  ])('shows a format %s with its template', async (pill, format, template) => {
    await render(
      <Playground
        testID='format'
        format={format}
      />
    )

    expect(screen.getByText(pill, HIDDEN)).toBeTruthy()
    expect(screen.getByLabelText(template, HIDDEN)).toBeTruthy()
    expect(cardStyle().borderColor).toBe(light.colors.lineDefault)
  })

  it('is one button for TalkBack, with everything the card shows', async () => {
    const onPress = jest.fn()
    await render(<Playground onPress={onPress} />)

    await fireEvent.press(
      screen.getByRole('button', {
        name: `HDFC Bank, Needs review, 84 messages · 20 May – 18 Aug, ${DEBIT.example}`,
      })
    )

    expect(onPress).toHaveBeenCalledTimes(1)
    expect(screen.queryByLabelText(DEBIT.example!)).toBeNull()
  })

  it('shows its template and no dates when it has no messages', async () => {
    await render(<Edges />)

    expect(screen.getByText('Unknown sender', HIDDEN)).toBeTruthy()
    expect(screen.getByText('0 messages', HIDDEN)).toBeTruthy()
    expect(screen.getByText('1,28,450 messages · 30 Dec 2025 – 18 Aug 2026', HIDDEN)).toBeTruthy()
  })

  it.each([
    ['money sent', DEBIT, Forward],
    ['a card', CARD, CreditCard],
    ['cash', CASH, Banknote],
    ['a wallet', WALLET, Wallet],
    ['money received', CREDIT, ArrowDownLeft],
    ['a bill', BILL, ReceiptText],
  ])('draws the icon of %s', async (_, format, icon) => {
    await render(<Playground format={format} />)

    expect(getIcon(icon).props.stroke).toBe(light.colors.brandLink)
  })

  it.each([
    ['Statuses', Statuses],
    ['Kinds', Kinds],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.getAllByRole('button')).toHaveLength(3)
  })
})
