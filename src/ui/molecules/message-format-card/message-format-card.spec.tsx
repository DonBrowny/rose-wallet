import { BILL, CARD, CASH, CREDIT, DEBIT, NO_KIND, STOPPED, WALLET } from '@/gallery/sample-formats'
import { light } from '@/theme/light'
import { getIcon } from '@/test-utils/host-queries'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import {
  ArrowDownLeft,
  Banknote,
  CircleAlert,
  CreditCard,
  Forward,
  Landmark,
  ReceiptText,
  Wallet,
} from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import * as stories from './message-format-card.stories'

const { Playground, Statuses, Kinds, Edges } = composeStories(stories)

/** The card's content: its button speaks for it, so TalkBack does not stop there. */
const HIDDEN = { includeHiddenElements: true }

const cardStyle = () => StyleSheet.flatten(screen.getByTestId('format-card', HIDDEN).props.style)

describe('MessageFormatCard', () => {
  it('shows a format that needs review with its latest message, its count and its dates', async () => {
    await render(<Playground testID='format' />)

    expect(screen.getByText('Money sent', HIDDEN)).toBeTruthy()
    expect(screen.getByText('Needs review', HIDDEN)).toBeTruthy()
    expect(screen.getByLabelText(DEBIT.example!, HIDDEN)).toBeTruthy()
    expect(screen.getByText('HDFC Bank · 84 messages · 20 May – 18 Aug', HIDDEN)).toBeTruthy()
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
        name: `Money sent, Needs review, HDFC Bank · 84 messages · 20 May – 18 Aug, ${DEBIT.example}`,
      })
    )

    expect(onPress).toHaveBeenCalledTimes(1)
    expect(screen.queryByLabelText(DEBIT.example!)).toBeNull()
  })

  it('shows its template and no dates when it has no messages', async () => {
    await render(<Edges />)

    expect(screen.getByText('Unknown sender · 0 messages', HIDDEN)).toBeTruthy()
    expect(
      screen.getByText('THEVERYLONGCOOPERATIVEBANKNAME · 1,28,450 messages · 30 Dec 2025 – 18 Aug 2026', HIDDEN)
    ).toBeTruthy()
  })

  it.each([
    ['Money sent', DEBIT, Forward],
    ['Card spend', CARD, CreditCard],
    ['Cash withdrawal', CASH, Banknote],
    ['Wallet payment', WALLET, Wallet],
    ['Money received', CREDIT, ArrowDownLeft],
    ['Bill payment', BILL, ReceiptText],
  ])('shows the title and the icon of %s', async (title, format, icon) => {
    await render(<Playground format={format} />)

    expect(screen.getByText(title, HIDDEN)).toBeTruthy()
    expect(getIcon(icon).props.stroke).toBe(light.colors.brandLink)
  })

  it('shows the name of the sender once, with a bank icon, when the words say no kind', async () => {
    await render(<Playground format={NO_KIND} />)

    expect(screen.getByText('THEVERYLONGCOOPERATIVEBANKNAME', HIDDEN)).toBeTruthy()
    expect(screen.getByText('3 messages · 30 Dec 2025 – 18 Aug 2026', HIDDEN)).toBeTruthy()
    expect(getIcon(Landmark)).toBeTruthy()
  })

  it.each([
    ['Statuses', Statuses],
    ['Kinds', Kinds],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.getAllByRole('button')).toHaveLength(3)
  })

  describe('a format in use that no longer reads its newest messages (#283)', () => {
    it('says so in the line under the message, in the warning colour, and TalkBack reads it with the card', async () => {
      await render(
        <Playground
          testID='format'
          format={STOPPED}
        />
      )

      expect(screen.getByText('In use', HIDDEN)).toBeTruthy()
      expect(screen.getByText('Can’t read its newest messages', HIDDEN)).toBeTruthy()
      expect(screen.queryByText(/37 messages/, HIDDEN)).toBeNull()
      expect(StyleSheet.flatten(screen.getByText('Can’t read its newest messages', HIDDEN).props.style).color).toBe(
        light.colors.warningText
      )
      expect(getIcon(CircleAlert)).toBeTruthy()
      expect(
        screen.getByRole('button', { name: new RegExp(`^Card spend, In use, Can’t read its newest messages, `) })
      ).toBeTruthy()
    })

    it('says nothing of it for a format that is not in use', async () => {
      await render(
        <Playground
          testID='format'
          format={{ ...STOPPED, status: 'needs-review' }}
        />
      )

      expect(screen.queryByText('Can’t read its newest messages', HIDDEN)).toBeNull()
    })
  })
})
