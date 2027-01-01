import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import * as stories from './expense-detail-view.stories'

const {
  Playground,
  FromSms,
  FromStatement,
  Typed,
  TypedWithoutName,
  FromScreenshot,
  SmsWithScreenshot,
  BankOnly,
  LongContent,
  DeleteDialog,
  Recategorise,
  AddReceipt,
  AddReceiptTyped,
  WithReceipts,
  KeepingReceipts,
  FiveReceipts,
  ReceiptTooLarge,
  ReceiptsLong,
  ReceiptsLongPhone,
  DeleteQuestion,
} = composeStories(stories)

describe('ExpenseDetailView', () => {
  it('shows the amount, merchant, date and time, and the facts of an SMS expense (58)', async () => {
    await render(<FromSms />)

    expect(screen.getByLabelText('₹560')).toBeTruthy()
    expect(screen.getByText('SUNRISE DAIRY')).toBeTruthy()
    expect(screen.getByText('Mon, 14 Dec 2026 · 9:21 AM')).toBeTruthy()
    expect(screen.getByLabelText('Category, Other')).toBeTruthy()
    expect(screen.getByLabelText('Source, Read from SMS')).toBeTruthy()
    expect(screen.getByLabelText('Account, ICICI · XX9876')).toBeTruthy()
    expect(screen.getByLabelText('Share of December, 0.9%')).toBeTruthy()
  })

  it('draws the merchant as data, 19 in the body font (titleLg)', async () => {
    await render(<FromSms />)

    expect(screen.getByRole('header', { name: 'SUNRISE DAIRY' })).toHaveStyle({ fontSize: 19, lineHeight: 24 })
  })

  it('shows the message it was read from, kept encrypted', async () => {
    await render(<FromSms />)

    expect(screen.getByText('Parsed from this message')).toBeTruthy()
    expect(screen.getByText(/Rs\.560\.00 spent on ICICI Bank Card/)).toBeTruthy()
    expect(screen.getByText('Kept encrypted on this phone')).toBeTruthy()
  })

  it('shows the statement line and no time for a statement expense', async () => {
    await render(<FromStatement />)

    expect(screen.getByLabelText('Source, Read from statement')).toBeTruthy()
    expect(screen.getByText('Parsed from this statement line')).toBeTruthy()
    expect(screen.getByText('UPI/DR/418211/BLUE TOKAI/HDFC/bluetokai@okhdfc')).toBeTruthy()
    expect(screen.getByText('Tue, 18 Aug 2026')).toBeTruthy()
    expect(screen.getByLabelText('Share of August, 1.2%')).toBeTruthy()
  })

  it('shows a typed expense with no message and no account', async () => {
    await render(<Typed />)

    expect(screen.getByLabelText('Source, Typed in')).toBeTruthy()
    expect(screen.queryByTestId('expense-detail-message')).toBeNull()
    expect(screen.queryByText('Account')).toBeNull()
  })

  it('titles a typed expense with no name by its category, also in Recategorise, and leaves it out of the delete question', async () => {
    await render(
      <TypedWithoutName
        confirmingDelete
        recategorise={Recategorise.args.recategorise!}
      />,
      { wrapper: GestureHandlerRootView }
    )

    expect(screen.getByRole('header', { name: 'Food & dining' })).toBeTruthy()
    expect(screen.getByText('Recategorise · Food & dining')).toBeTruthy()
    expect(screen.getByText('Delete this expense of ₹120? It comes off your totals straight away.')).toBeTruthy()
    expect(screen.queryByText(/Unknown/)).toBeNull()
  })

  it('keeps Unknown for an SMS whose merchant could not be read', async () => {
    await render(<FromSms expense={{ ...FromSms.args.expense!, merchantName: 'Unknown' }} />)

    expect(screen.getByRole('header', { name: 'Unknown' })).toBeTruthy()
  })

  it('shows what is known of the account', async () => {
    await render(<BankOnly />)

    expect(screen.getByLabelText('Account, ICICI')).toBeTruthy()
  })

  it('shows paise, and no message card when the text could not be read', async () => {
    await render(<LongContent />)

    expect(screen.getByLabelText('₹1,25,000.50')).toBeTruthy()
    expect(screen.getByLabelText('Share of December, 50%')).toBeTruthy()
    expect(screen.queryByTestId('expense-detail-message')).toBeNull()
  })

  it('shows the part of the screenshot it was read from, which opens the whole image (82)', async () => {
    const onOpenScreenshot = jest.fn()
    await render(<FromScreenshot onOpenScreenshot={onOpenScreenshot} />)

    expect(screen.getByLabelText('Source, Read from screenshot')).toBeTruthy()
    expect(screen.getByLabelText('UPI reference, 636248107352')).toBeTruthy()
    expect(screen.queryByTestId('expense-detail-message')).toBeNull()
    await fireEvent.press(
      screen.getByRole('button', {
        name: 'Read from this screenshot: Blue Tokai Coffee, ₹480, 28 Dec 2026, 9:12 AM. Kept encrypted on this phone',
      })
    )
    expect(onOpenScreenshot).toHaveBeenCalledTimes(1)
  })

  it('shows the message first, then the screenshot, when an SMS brought the expense', async () => {
    await render(<SmsWithScreenshot />)

    expect(screen.getByLabelText('Source, Read from SMS')).toBeTruthy()
    const heard = talkBackStops(screen.container).map(({ name }) => name)
    const message = heard.indexOf('Parsed from this message')
    const screenshot = heard.findIndex((name) => name.startsWith('Read from this screenshot: Sri Lakshmi'))
    expect(message).toBeGreaterThan(-1)
    expect(screenshot).toBeGreaterThan(message)
  })

  it('says nothing of a screenshot or a UPI reference when there is none', async () => {
    await render(<FromSms />)

    expect(screen.queryByTestId('expense-detail-screenshot')).toBeNull()
    expect(screen.queryByText('UPI reference')).toBeNull()
  })

  it('has no receipts and no place to add one when their prop is left out', async () => {
    for (const Story of [FromSms, Typed, FromScreenshot]) {
      await render(<Story />)
      expect(screen.queryByTestId(/^expense-receipts/)).toBeNull()
      await screen.unmount()
    }
  })

  it.each([
    ['the message (86)', AddReceipt, 'Kept encrypted on this phone'],
    ['the facts of a typed expense', AddReceiptTyped, 'Share of August, 0.3%'],
  ])('has the place to add a receipt after %s, and before the buttons', async (_, Story, before) => {
    const onAdd = jest.fn()
    await render(<Story receipts={{ receipts: [], onAdd, onOpen: jest.fn() }} />)

    const heard = talkBackStops(screen.container).map(({ name }) => name)
    expect(heard.slice(-4)).toEqual([before, 'Add a receipt', 'Recategorise', 'Edit'])
    await fireEvent.press(screen.getByRole('button', { name: 'Add a receipt' }))
    expect(onAdd).toHaveBeenCalledTimes(1)
  })

  it('opens the receipt that is tapped (88)', async () => {
    const onOpen = jest.fn()
    await render(<WithReceipts receipts={{ ...WithReceipts.args.receipts!, onOpen }} />)

    expect(screen.getByRole('header', { name: 'Receipts, 3 of 5' })).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Receipt 2 of 3, PDF' }))
    expect(onOpen).toHaveBeenCalledWith(2)
  })

  it.each([
    [0, 'It comes off your totals straight away.'],
    [1, 'It comes off your totals straight away, and its receipt is deleted with it.'],
    [3, 'It comes off your totals straight away, and its 3 receipts are deleted with it.'],
  ])('says in the delete question what goes with %i receipts (101)', async (count, end) => {
    const receipts = WithReceipts.args.receipts!
    await render(
      <WithReceipts
        confirmingDelete
        receipts={{ ...receipts, receipts: receipts.receipts.slice(0, count) }}
      />
    )
    expect(screen.getByText(`Delete this expense of ₹5,539 from Kaveri Electronics? ${end}`)).toBeTruthy()
  })

  it('calls back for Back, the bin and Edit', async () => {
    const onBack = jest.fn()
    const onDelete = jest.fn()
    const onEdit = jest.fn()
    await render(
      <FromSms
        onBack={onBack}
        onDelete={onDelete}
        onEdit={onEdit}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Delete expense' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }))

    expect(onBack).toHaveBeenCalledTimes(1)
    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(onEdit).toHaveBeenCalledTimes(1)
  })

  it('asks before deleting, naming the amount and the merchant (61)', async () => {
    const onConfirmDelete = jest.fn()
    const onCancelDelete = jest.fn()
    await render(
      <DeleteDialog
        onConfirmDelete={onConfirmDelete}
        onCancelDelete={onCancelDelete}
      />
    )

    expect(screen.getByText('Delete expense?')).toBeTruthy()
    expect(
      screen.getByText('Delete this expense of ₹560 from SUNRISE DAIRY? It comes off your totals straight away.')
    ).toBeTruthy()

    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancelDelete).toHaveBeenCalledTimes(1)
    expect(onConfirmDelete).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))
    expect(onConfirmDelete).toHaveBeenCalledTimes(1)
  })

  it('has no dialog until the bin is pressed', async () => {
    await render(<FromSms />)

    expect(screen.queryByText('Delete expense?')).toBeNull()
  })

  it('has Recategorise beside Edit', async () => {
    const onRecategorise = jest.fn()
    await render(<FromSms onRecategorise={onRecategorise} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Recategorise' }))
    expect(onRecategorise).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy()
  })

  it('shows the Recategorise sheet over the expense (60)', async () => {
    const onMove = jest.fn()
    await render(
      <Recategorise
        expense={{ ...Recategorise.args.expense!, categoryId: 2, categoryName: 'Groceries' }}
        recategorise={{ ...Recategorise.args.recategorise!, onMove }}
      />,
      { wrapper: GestureHandlerRootView }
    )

    expect(screen.getByText('Recategorise · SUNRISE DAIRY')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Groceries' }).props.accessibilityState).toEqual({ checked: true })
    await fireEvent.press(screen.getByRole('radio', { name: 'Transport' }))
    await fireEvent.press(screen.getByTestId('recategorise-move'))
    expect(onMove).toHaveBeenCalledWith(3, false)
  })

  it.each([
    ['Playground', Playground],
    ['FromSms', FromSms],
    ['FromStatement', FromStatement],
    ['Typed', Typed],
    ['TypedWithoutName', TypedWithoutName],
    ['FromScreenshot', FromScreenshot],
    ['SmsWithScreenshot', SmsWithScreenshot],
    ['BankOnly', BankOnly],
    ['LongContent', LongContent],
    ['DeleteDialog', DeleteDialog],
    ['KeepingReceipts', KeepingReceipts],
    ['FiveReceipts', FiveReceipts],
    ['ReceiptTooLarge', ReceiptTooLarge],
    ['ReceiptsLong', ReceiptsLong],
    ['ReceiptsLongPhone', ReceiptsLongPhone],
    ['DeleteQuestion', DeleteQuestion],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
