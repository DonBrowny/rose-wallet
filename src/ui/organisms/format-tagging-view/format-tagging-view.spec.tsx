import { light } from '@/theme/light'
import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './format-tagging-view.stories'

const {
  Playground,
  AmountStep,
  MerchantStep,
  MerchantJoined,
  Checked,
  PickedAgain,
  LastExample,
  Approving,
  ApproveFailed,
  InUse,
  OneExample,
  NoMessages,
  Loading,
  LoadFailed,
  Gone,
  JoinedWords,
  LongMessage,
  Narrow,
  WouldReadOtherMerchant,
  WouldReadOtherAmount,
  CantRead,
  WouldReadLongName,
  Interactive,
} = composeStories(stories)

const word = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (name: string | RegExp) => fireEvent.press(word(name))
const rowValue = (field: 'amount' | 'merchant') => screen.getByTestId(`tagging-row-${field}-value`)

describe('FormatTaggingView', () => {
  it('asks for the amount first (17)', async () => {
    await render(<AmountStep />)

    expect(screen.getByRole('header', { name: 'Tap the amount' })).toBeTruthy()
    expect(screen.getByText('Tap the part of the message that is the money spent.')).toBeTruthy()
    expect(screen.getByText('Example 1 of 3')).toBeTruthy()
    expect(screen.getByText('Needs review')).toBeTruthy()
    expect(screen.getByText('HDFC Bank')).toBeTruthy()
    expect(screen.getByText('Today · 9:12 AM · from AD-HDFCBK-S')).toBeTruthy()
    expect(rowValue('amount')).toHaveTextContent('Tap it in the message above')
    expect(rowValue('merchant')).toHaveTextContent('Not set')
    expect(screen.getByTestId('tagging-row-amount-to-do', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.queryByText(/Transaction ID/)).toBeNull()
    expect(word('Next example')).toBeDisabled()
  })

  it('lets only a word with a number be tapped as the amount', async () => {
    const onTapWord = jest.fn()
    await render(<AmountStep onTapWord={onTapWord} />)

    await press('Rs.480.00')
    await press('debited')
    await press('18-08-26')

    expect(onTapWord).toHaveBeenCalledTimes(1)
    expect(onTapWord).toHaveBeenCalledWith(2)
    expect(word('debited')).toBeDisabled()
  })

  it('shows the tagged amount, and the merchant as it is tapped', async () => {
    const onTapWord = jest.fn()
    await render(<MerchantStep onTapWord={onTapWord} />)

    expect(screen.getByRole('header', { name: 'Tap the merchant' })).toBeTruthy()
    expect(rowValue('amount')).toHaveTextContent('₹480.00')
    expect(rowValue('merchant')).toHaveTextContent('BLUE')
    expect(word('Rs.480.00, amount')).toBeSelected()
    expect(word('BLUE, merchant')).toBeSelected()

    await press('Rs.480.00, amount')
    await press('TOKAI.')
    expect(onTapWord).toHaveBeenCalledTimes(1)
  })

  it('joins neighbouring merchant words into one highlight', async () => {
    await render(<MerchantJoined />)

    expect(rowValue('merchant')).toHaveTextContent('BLUE TOKAI')
    expect(word('BLUE, merchant')).toHaveStyle({
      paddingRight: 8,
      borderTopRightRadius: 0,
      backgroundColor: light.colors.surfaceSelected,
    })
    expect(word('TOKAI., merchant')).toHaveStyle({ paddingRight: 5, borderTopLeftRadius: 0 })
    expect(screen.getByTestId('tagging-run-11')).toHaveStyle({ marginRight: -3 })
    expect(screen.getByTestId('tagging-run-12')).toHaveStyle({ marginRight: 0 })
    expect(word('to')).not.toHaveStyle({ backgroundColor: light.colors.surfaceSelected })
  })

  it('shows what the app read, ready for Next, and lets a row be tagged again', async () => {
    const onPick = jest.fn()
    const onNext = jest.fn()
    const onTapWord = jest.fn()
    await render(
      <Checked
        onPick={onPick}
        onNext={onNext}
        onTapWord={onTapWord}
      />
    )

    expect(screen.getByRole('header', { name: 'Check the amount and merchant' })).toBeTruthy()
    expect(screen.getByTestId('tagging-row-amount-done', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByTestId('tagging-row-merchant-done', { includeHiddenElements: true })).toBeTruthy()
    expect(word('Ref')).toBeDisabled()

    await press('Ref')
    await press('Merchant, BLUE TOKAI')
    await press('Next example')
    expect(onTapWord).not.toHaveBeenCalled()
    expect(onPick).toHaveBeenCalledWith('merchant')
    expect(onNext).toHaveBeenCalledTimes(1)
  })

  it('tells TalkBack what a row does: "again" only for one that is tagged', async () => {
    const hint = (field: string) => screen.getByTestId(`tagging-row-${field}`).props.accessibilityHint

    const { rerender } = await render(<AmountStep />)
    expect(hint('merchant')).toBe('Tag the merchant')

    await rerender(<Checked />)
    expect(hint('merchant')).toBe('Tag the merchant again')
  })

  it('takes taps for a picked row', async () => {
    await render(<PickedAgain />)

    expect(screen.getByRole('header', { name: 'Tap the amount' })).toBeTruthy()
    expect(word('Amount, ₹480.00')).toBeSelected()
    expect(word('Rs.480.00, amount')).toBeEnabled()
    expect(word('BLUE, merchant')).toBeDisabled()
  })

  it('approves on the last example, and goes back to the one before', async () => {
    const onBack = jest.fn()
    await render(<LastExample onBack={onBack} />)

    expect(screen.getByText('Example 3 of 3')).toBeTruthy()
    expect(rowValue('merchant')).toHaveTextContent('CHAAYOS')
    expect(word('Approve')).toBeEnabled()

    await press('Previous example')
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('holds the buttons while it approves', async () => {
    await render(<Approving />)

    expect(word('Approving…')).toBeDisabled()
    expect(word('Not an expense')).toBeDisabled()
  })

  it('says when approval failed, and keeps the taps', async () => {
    await render(<ApproveFailed />)

    expect(screen.getByText('Rose couldn’t learn this format')).toBeTruthy()
    expect(screen.getByText('Check the amount and merchant in each example, then approve again.')).toBeTruthy()
    expect(rowValue('merchant')).toHaveTextContent('CHAAYOS')
    expect(word('Approve')).toBeEnabled()
  })

  it('marks a new format as not an expense', async () => {
    const onNotExpense = jest.fn()
    await render(<Playground onNotExpense={onNotExpense} />)

    await press('Not an expense')
    expect(onNotExpense).toHaveBeenCalledTimes(1)
  })

  it('has no "Not an expense" for a format in use', async () => {
    await render(<InUse />)

    expect(screen.getByText('In use')).toBeTruthy()
    expect(screen.queryByText('Not an expense')).toBeNull()
    expect(word('Next example')).toBeEnabled()
  })

  it('approves a format with one message', async () => {
    await render(<OneExample />)

    expect(screen.getByText('Example 1 of 1')).toBeTruthy()
    expect(word('Approve')).toBeEnabled()
  })

  it('says when there is no message to tag, and can still ignore the format', async () => {
    const onNotExpense = jest.fn()
    await render(<NoMessages onNotExpense={onNotExpense} />)

    expect(screen.getByText('No messages to tag')).toBeTruthy()
    expect(screen.queryByText('Next example')).toBeNull()
    await press('Not an expense')
    expect(onNotExpense).toHaveBeenCalledTimes(1)
  })

  it('loads, and offers to try again when it cannot', async () => {
    const onRetry = jest.fn()
    await render(<Loading />)
    expect(screen.getByLabelText('Loading the message format')).toBeTruthy()

    await render(<LoadFailed onRetry={onRetry} />)
    expect(screen.getByText('Something went wrong')).toBeTruthy()
    await press('Try again')
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('says when the format is gone, with only Back', async () => {
    const onBack = jest.fn()
    await render(<Gone onBack={onBack} />)

    expect(screen.getByText('This format is gone')).toBeTruthy()
    expect(screen.queryByText('Try again')).toBeNull()
    await press('Back')
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('splits words joined by punctuation, and draws them with no space between', async () => {
    const onTapWord = jest.fn()
    await render(
      <JoinedWords
        active='merchant'
        onTapWord={onTapWord}
      />
    )

    expect(rowValue('merchant')).toHaveTextContent('swiggy@ybl')
    expect(word('swiggy@ybl, merchant')).toHaveStyle({ paddingLeft: 5, paddingRight: 0 })
    expect(word('(UPI')).toHaveStyle({ paddingLeft: 0, paddingRight: 5 })
    await press('(UPI')
    expect(onTapWord).toHaveBeenCalledTimes(1)
  })

  it('announces a new prompt to TalkBack', async () => {
    await render(<AmountStep />)

    expect(screen.getByTestId('tagging-prompt-region')).toHaveProp('accessibilityLiveRegion', 'polite')
  })

  it('shows a long message and a large amount, also at 360 dp', async () => {
    await render(<LongMessage />)
    expect(rowValue('amount')).toHaveTextContent('₹1,23,45,678.90')
    expect(rowValue('merchant')).toHaveTextContent(/^THE GREAT INDIAN GROCERY/)

    await render(<Narrow />)
    expect(word('https://')).toBeTruthy()
    expect(word('example.com/')).toBeTruthy()
  })

  it('tags three examples with TalkBack: each word and row is a labelled button', async () => {
    await render(<Interactive />)

    expect(screen.getByRole('header', { name: 'Tap the amount' })).toBeTruthy()
    await press('Rs.480.00')
    expect(screen.getByRole('header', { name: 'Tap the merchant' })).toBeTruthy()
    await press('BLUE')
    await press('TOKAI.')
    expect(rowValue('merchant')).toHaveTextContent('BLUE TOKAI')

    await press('Next example')
    expect(screen.getByText('Example 2 of 3')).toBeTruthy()
    expect(screen.getByRole('header', { name: 'Check the amount and merchant' })).toBeTruthy()
    expect(rowValue('merchant')).toHaveTextContent('AMAZON PAY INDIA')

    await press('Previous example')
    expect(rowValue('merchant')).toHaveTextContent('BLUE TOKAI')
    await press('Next example')
    await press('Next example')
    expect(screen.getByText('Example 3 of 3')).toBeTruthy()

    await press('Approve')
    expect(screen.getByText('Rose couldn’t learn this format')).toBeTruthy()
    expect(rowValue('merchant')).toHaveTextContent('CHAAYOS')
  })

  describe('when Approve refused the tags (#278)', () => {
    const banner = () => screen.getByTestId('tagging-approve-error')

    it('names the example Rose would read with another merchant, with both names, and keeps its taps', async () => {
      await render(<WouldReadOtherMerchant />)

      expect(screen.getByText('Example 2 of 3')).toBeTruthy()
      expect(screen.getByText('Rose would read example 2 wrong')).toBeTruthy()
      expect(
        screen.getByText('You tagged “AMAZON”. Rose would read “AMAZON PAY INDIA”. Check the tags, then approve again.')
      ).toBeTruthy()
      expect(rowValue('merchant')).toHaveTextContent('AMAZON')
      expect(word('Next example')).toBeEnabled()
    })

    it('names the example Rose would read with another amount, with both amounts', async () => {
      await render(<WouldReadOtherAmount />)

      expect(screen.getByText('Rose would read example 2 wrong')).toBeTruthy()
      expect(
        screen.getByText('You tagged ₹24,310.00. Rose would read ₹1,299.00. Check the tags, then approve again.')
      ).toBeTruthy()
      expect(rowValue('amount')).toHaveTextContent('₹24,310.00')
    })

    it('names the examples Rose can’t read, and says they stay in the review', async () => {
      await render(<CantRead />)

      expect(screen.getByText('Rose can’t read examples 2 and 3')).toBeTruthy()
      expect(
        screen.getByText(
          'They are worded differently from the others. Check the tags. If they are right, go back: these messages stay in the review.'
        )
      ).toBeTruthy()
    })

    it('shows a long name in full', async () => {
      await render(<WouldReadLongName />)

      expect(
        screen.getByText(
          'You tagged “THE GREAT INDIAN GROCERY AND GENERAL STORES”. Rose would read “THE GREAT INDIAN GROCERY AND GENERAL STORES PRIVATE LIMITED KORAMANGALA”. Check the tags, then approve again.'
        )
      ).toBeTruthy()
    })

    it('is heard once by TalkBack, with the example’s number, in a live region', async () => {
      await render(<WouldReadOtherMerchant />)

      expect(screen.getByTestId('tagging-approve-error-region')).toHaveProp('accessibilityLiveRegion', 'polite')
      expect(screen.getByTestId('tagging-approve-error-region')).toContainElement(banner())
      const heard = talkBackStops(screen.container).filter(({ name }) =>
        name.includes('Rose would read example 2 wrong')
      )
      expect(heard).toHaveLength(1)
      expect(heard[0].name).toMatch(/^Rose would read example 2 wrong, You tagged “AMAZON”/)
    })
  })
})
