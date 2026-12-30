import { FIVE_RECEIPTS } from '@/gallery/sample-receipts'
import { STORY_ENTRY_CATEGORIES } from '@/gallery/story-categories'
import { getByHostType, getIcon } from '@/test-utils/host-queries'
import { talkBackStops } from '@/test-utils/talkback'
import { light } from '@/theme/light'
import type { ReceiptPreview } from '@/types/receipt'
import { ToastHost } from '@/ui/molecules/toast/toast-host'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen, within } from '@testing-library/react-native'
import { X } from 'lucide-react-native'
import { ScrollView, StyleSheet } from 'react-native'
import { ManualEntryView, type ManualEntryViewProps } from './manual-entry-view'
import * as stories from './manual-entry-view.stories'

const {
  Playground,
  Empty,
  Filled,
  LargeAmount,
  LongNames,
  Narrow,
  Small,
  NoCategories,
  Naming,
  NamingNoAmount,
  NamingNarrow,
  Saving,
  SaveFailed,
  SavingReceipts,
  SavingWaits,
  AddReceipt,
  WithReceipts,
  FiveReceiptsNarrow,
  SmallWithReceipts,
  NamingWithReceipts,
  TakeOffReceipts,
} = composeStories(stories)

const saveButton = () => screen.getByRole('button', { name: 'Save expense' })

const layOut = (height: number) =>
  fireEvent(screen.getByTestId('entry-scroll'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 360, height } },
  })

async function renderView(props: Partial<ManualEntryViewProps> = {}) {
  const handlers = {
    onAmountKey: jest.fn(),
    onPressAmount: jest.fn(),
    onSelectCategory: jest.fn(),
    onChangeName: jest.fn(),
    onBack: jest.fn(),
    onSave: jest.fn(),
  }
  await render(
    <ManualEntryView
      amount='480.5'
      categories={STORY_ENTRY_CATEGORIES}
      categoryId={1}
      now={new Date(2026, 11, 21, 9, 30)}
      name=''
      {...handlers}
      {...props}
    />
  )
  return handlers
}

describe('ManualEntryView', () => {
  it('asks for an amount, and keeps Save off, until there is one', async () => {
    const { onSave } = await renderView({ amount: '' })

    expect(screen.getByLabelText('Amount, ₹0')).toBeTruthy()
    expect(screen.getByText('Enter an amount')).toBeTruthy()
    expect(saveButton()).toBeDisabled()
    await fireEvent.press(saveButton())
    expect(onSave).not.toHaveBeenCalled()
  })

  it.each(['0.', '0.0'])('counts %s as no amount', async (amount) => {
    await renderView({ amount })

    expect(screen.getByText('Enter an amount')).toBeTruthy()
    expect(saveButton()).toBeDisabled()
  })

  it('shows the amount as it is typed, and turns Save on', async () => {
    const { onSave } = await renderView({ amount: '123456.' })

    expect(screen.getByLabelText('Amount, ₹1,23,456.')).toBeTruthy()
    expect(screen.queryByText('Enter an amount')).toBeNull()
    await fireEvent.press(saveButton())
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('says when the expense will be saved once there is an amount, in the place and style of "Enter an amount"', async () => {
    const { rerender } = await render(<Empty />)
    const hintStyle = StyleSheet.flatten(screen.getByText('Enter an amount').props.style)
    expect(hintStyle.color).toBe(light.colors.textSubtle)

    await rerender(<Empty amount='480' />)
    expect(screen.queryByText('Enter an amount')).toBeNull()
    const when = screen.getByText('Today · 9:30 AM')
    expect(StyleSheet.flatten(when.props.style)).toEqual(hintStyle)
    expect(when.props.onPress).toBeUndefined()

    await rerender(
      <Empty
        amount='480'
        now={new Date(2026, 11, 21, 9, 31)}
      />
    )
    expect(screen.getByText('Today · 9:31 AM')).toBeTruthy()
  })

  it.each([
    ['', '0', light.colors.amountPlaceholder],
    ['0.', '0.', light.colors.textPrimary],
    ['480', '480', light.colors.textPrimary],
  ])('draws the amount "%s" as %s in its colour, beside a ₹ in textSubtle', async (amount, shown, color) => {
    await renderView({ amount })

    expect(StyleSheet.flatten(within(screen.getByTestId('entry-amount')).getByText(shown).props.style).color).toBe(
      color
    )
    expect(StyleSheet.flatten(screen.getByText('₹').props.style).color).toBe(light.colors.textSubtle)
  })

  it('asks what it was in one line of up to 40 characters, with a capital first and Done on the keyboard', async () => {
    await renderView()

    const field = screen.getByLabelText('What was it?')
    expect(screen.getByText('What was it?')).toBeTruthy()
    expect(field.props).toMatchObject({
      placeholder: 'Optional, e.g. Auto to office',
      autoCapitalize: 'sentences',
      maxLength: 40,
      returnKeyType: 'done',
    })
    expect(field.props.multiline).toBeFalsy()
  })

  it("brings the keypad back with a tap on the amount, which is a button only while the phone's keyboard is up", async () => {
    const { onPressAmount } = await renderView({ isKeyboardShown: true })
    await fireEvent.press(screen.getByRole('button', { name: 'Amount, ₹480.5' }))
    expect(onPressAmount).toHaveBeenCalledTimes(1)
  })

  it('does nothing on a tap on the amount while the keypad is there', async () => {
    const { onPressAmount } = await renderView()

    expect(screen.queryByRole('button', { name: 'Amount, ₹480.5' })).toBeNull()
    await fireEvent.press(screen.getByLabelText('Amount, ₹480.5'))
    expect(onPressAmount).not.toHaveBeenCalled()
  })

  it('keeps the amount out of the scroll, so it stays in view above the keyboard', async () => {
    await renderView({ isKeyboardShown: true })
    const scroll = getByHostType('RCTScrollView')

    expect(within(scroll).getByLabelText('What was it?')).toBeTruthy()
    expect(within(scroll).queryByTestId('entry-amount')).toBeNull()
  })

  it.each([
    [true, 1],
    [false, 0],
  ])('scrolls the name into view when the room changes, with the keyboard up: %s', async (isKeyboardShown, times) => {
    const scrollToEnd = jest.spyOn(ScrollView.prototype, 'scrollToEnd')
    scrollToEnd.mockClear()
    await renderView({ isKeyboardShown })

    await layOut(300)
    expect(scrollToEnd).toHaveBeenCalledTimes(times)
  })

  it('brings the name into view, not the receipts under it, when the keyboard comes up', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo')
    const scrollToEnd = jest.spyOn(ScrollView.prototype, 'scrollToEnd')
    scrollTo.mockClear()
    scrollToEnd.mockClear()
    await render(<WithReceipts isKeyboardShown />)
    // The scroll is laid out first: nothing is known of the name yet.
    await layOut(120)
    expect(scrollTo).not.toHaveBeenCalled()
    await fireEvent(screen.getByTestId('entry-name-place'), 'layout', {
      nativeEvent: { layout: { x: 20, y: 150, width: 320, height: 70 } },
    })

    // The field ends at 220, and 16 of the room under it.
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 116, animated: false })
    await layOut(100)
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 136, animated: false })
    await layOut(400)
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: false })
    expect(scrollToEnd).not.toHaveBeenCalled()
  })

  it('has no receipts and no place to add one when their prop is left out', async () => {
    await render(<Filled />)
    expect(screen.queryByTestId(/^entry-receipts/)).toBeNull()
  })

  it('has the place to add a receipt under the name, in the scroll (96)', async () => {
    const onAdd = jest.fn()
    await render(<AddReceipt receipts={{ receipts: [], onAdd, onTakeOff: jest.fn() }} />)

    const scroll = within(getByHostType('RCTScrollView'))
    await fireEvent.press(scroll.getByRole('button', { name: 'Add a receipt, optional' }))
    expect(onAdd).toHaveBeenCalledTimes(1)
    expect(talkBackStops(getByHostType('RCTScrollView')).at(-1)?.name).toBe('Add a receipt, optional')
  })

  it('takes a receipt off in the story, and says so with Undo (97)', async () => {
    await render(
      <>
        <TakeOffReceipts />
        <ToastHost />
      </>
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Take off receipt 2' }))
    expect(screen.getByRole('header', { name: 'Receipts, 2 of 5' })).toBeTruthy()
    expect(screen.getByText('Receipt taken off')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByRole('header', { name: 'Receipts, 3 of 5' })).toBeTruthy()
  })

  it('brings the first receipt into view, and leaves the scroll alone for the next ones', async () => {
    const scrollToEnd = jest.spyOn(ScrollView.prototype, 'scrollToEnd')
    scrollToEnd.mockClear()
    const at = (receipts: ReceiptPreview[], adding = 0) => (
      <SmallWithReceipts receipts={{ receipts, adding, onAdd: jest.fn(), onTakeOff: jest.fn() }} />
    )
    const layOutReceipts = (height: number) =>
      fireEvent(screen.getByTestId('entry-receipts-place'), 'layout', {
        nativeEvent: { layout: { x: 0, y: 220, width: 320, height } },
      })
    await render(at([]))
    await layOutReceipts(48)
    expect(scrollToEnd).not.toHaveBeenCalled()

    // Its place is there before it is stored.
    await screen.rerender(at([], 1))
    await layOutReceipts(84)
    expect(scrollToEnd).toHaveBeenCalledTimes(1)
    await screen.rerender(at([FIVE_RECEIPTS[0]], 1))
    await layOutReceipts(85)
    expect(scrollToEnd).toHaveBeenCalledTimes(1)

    // The first one again, after all were taken off.
    await screen.rerender(at([]))
    await layOutReceipts(48)
    await screen.rerender(at([FIVE_RECEIPTS[0]]))
    await layOutReceipts(84)
    expect(scrollToEnd).toHaveBeenCalledTimes(2)
  })

  it('lies under a layer while a save takes a while, which says what it waits for', async () => {
    await render(<SavingReceipts />)
    expect(talkBackStops(screen.container).map(({ name }) => name)).toEqual(['Saving your expense'])
    expect(screen.getByText('Saving…', { includeHiddenElements: true })).toBeTruthy()

    await screen.rerender(<SavingWaits />)
    expect(screen.getByLabelText('Saving your expense. Waiting for a receipt to arrive')).toBeTruthy()
  })

  it('never lets the scroll shrink to nothing, where Android would take the focus from the name', async () => {
    await renderView()
    expect(screen.getByTestId('entry-scroll')).toHaveStyle({ minHeight: 1 })
  })

  it("keeps Save off at ₹0 while the phone's keyboard is up", async () => {
    await render(<NamingNoAmount />)

    expect(screen.queryByTestId('keypad')).toBeNull()
    expect(saveButton()).toBeDisabled()
  })

  it('turns Save off while it saves', async () => {
    await renderView({ isSaving: true })
    expect(saveButton()).toBeDisabled()
  })

  it('passes on the keys, the category, the name and Back', async () => {
    const { onAmountKey, onSelectCategory, onChangeName, onBack } = await renderView()

    await fireEvent.press(screen.getByRole('button', { name: '7' }))
    expect(onAmountKey).toHaveBeenCalledWith('7')
    expect(screen.getByRole('button', { name: 'Food & dining' })).toBeSelected()
    await fireEvent.press(screen.getByRole('button', { name: 'Bills' }))
    expect(onSelectCategory).toHaveBeenCalledWith(4)
    await fireEvent.changeText(screen.getByLabelText('What was it?'), 'Chai')
    expect(onChangeName).toHaveBeenCalledWith('Chai')
    expect(getIcon(X)).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('leaves the category out when there is none to pick, and can still save', async () => {
    await renderView({ categories: [], categoryId: null })

    expect(screen.queryByText('Category')).toBeNull()
    expect(saveButton()).toBeEnabled()
  })

  it("gives the keypad's place to the phone's keyboard", async () => {
    await renderView({ isKeyboardShown: true })

    expect(screen.queryByTestId('keypad')).toBeNull()
    expect(saveButton()).toBeEnabled()
  })

  it('takes an amount, a category and a name in the story', async () => {
    await render(<Playground />)

    for (const key of ['1', '2', '0', 'Decimal point', '5'])
      await fireEvent.press(screen.getByRole('button', { name: key }))
    await fireEvent.press(screen.getByRole('button', { name: 'Groceries' }))
    await fireEvent.changeText(screen.getByLabelText('What was it?'), 'Milk')

    expect(screen.getByLabelText('Amount, ₹120.5')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Groceries' })).toBeSelected()
    expect(screen.getByDisplayValue('Milk')).toBeTruthy()
  })

  it.each([
    ['Empty', Empty, '₹0'],
    ['Filled', Filled, '₹480.50'],
    ['LargeAmount', LargeAmount, '₹9,99,99,999.99'],
    ['LongNames', LongNames, '₹1,250'],
    ['Narrow', Narrow, '₹9,99,99,999.99'],
    ['Small', Small, '₹480'],
    ['NoCategories', NoCategories, '₹480'],
    ['Naming', Naming, '₹480'],
    ['NamingNoAmount', NamingNoAmount, '₹0'],
    ['NamingNarrow', NamingNarrow, '₹9,99,99,999.99'],
    ['Saving', Saving, '₹480'],
    ['SaveFailed', SaveFailed, '₹480'],
    ['SavingReceipts', SavingReceipts, '₹5,539'],
    ['SavingWaits', SavingWaits, '₹5,539'],
    ['FiveReceiptsNarrow', FiveReceiptsNarrow, '₹5,539'],
    ['SmallWithReceipts', SmallWithReceipts, '₹5,539'],
    ['NamingWithReceipts', NamingWithReceipts, '₹5,539'],
  ])('renders the %s story', async (_, Story, amount) => {
    await render(<Story />)
    expect(screen.getByLabelText(`Amount, ${amount}`, { includeHiddenElements: true })).toBeTruthy()
  })
})
