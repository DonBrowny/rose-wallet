import { TAP_PAUSE } from '@/hooks/use-tap-pause'
import { talkBackStops } from '@/test-utils/talkback'
import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, StyleSheet } from 'react-native'
import type { AlreadyRecordedState, CheckState, NoAmountState } from './screenshot-sheet-state'
import * as stories from './screenshot-sheet.stories'

const {
  Playground,
  Reading,
  Added,
  AddedLong,
  AddedNameNotRemembered,
  AddedNameOffer,
  AddedNameOfferLong,
  AddedNameRemembered,
  Check,
  CheckLong,
  CheckNoDate,
  Saving,
  CouldNotSave,
  CheckEditingAmount,
  AlreadyInRose,
  AlreadyInRoseFromStatement,
  AlreadyInRoseTyped,
  AlreadyInRoseFromScreenshot,
  AlreadyInRoseUnchanged,
  AlreadyRecorded,
  AlreadyRecordedDeleted,
  AlreadyRecordedNoDate,
  NoAmount,
  NoAmountNoMerchant,
  Failed,
  Pending,
  Received,
  NoPayment,
  Unreadable,
  SecondOfFour,
  FirstOfMany,
} = composeStories(stories)

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const heard = () => talkBackStops(screen.container).map(({ name }) => name)
/** The labels of the buttons at the foot, from the left. */
const actions = () => talkBackStops(screen.getByTestId('screenshot-sheet-actions')).map(({ name }) => name)
const pause = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, TAP_PAUSE)))

const COFFEE = 'Blue Tokai Coffee, ₹480, 28 Dec 2026, 9:12 AM'
const KEPT = 'Kept encrypted on this phone'
const LONG_MERCHANT = 'Sri Lakshmi Venkateswara Provision Stores and General Merchants'

// Each state, as TalkBack reads it: what happened, the amount and the merchant come first, the buttons last.
it.each([
  ['Reading', Reading, ['Reading the screenshot', 'On this phone. Nothing is sent anywhere.', 'Cancel']],
  [
    'Added',
    Added,
    [
      'Added',
      '₹480',
      'Blue Tokai Coffee',
      'Mon, 28 Dec 2026 · 9:12 AM',
      'Category, Food & dining, Your usual for this merchant',
      `Read from this screenshot: ${COFFEE}. ${KEPT}`,
      'Undo',
      'Done',
    ],
  ],
  [
    'AddedNameOffer',
    AddedNameOffer,
    [
      'Added',
      '₹1,245',
      'Balaji Stores',
      'Sun, 27 Dec 2026 · 7:40 PM',
      'Category, Groceries',
      'Always use Balaji Stores for Shree Balaji Provision Stores?',
      'Yes, always use Balaji Stores',
      `Read from this screenshot: Shree Balaji Provision Stores, ₹1,245, 27 Dec 2026, 7:40 PM. ${KEPT}`,
      'Undo',
      'Done',
    ],
  ],
  [
    'Check',
    Check,
    [
      'Check and add',
      '₹1,245, Shree Balaji Provision Stores',
      'Edit amount',
      'Sun, 27 Dec 2026 · 7:40 PM',
      'Merchant · new to Rose',
      'Category',
      'Groceries',
      'Food & dining',
      'Shopping',
      'Bills',
      'All categories',
      'Pick one, and Rose remembers it for this merchant.',
      'Read from this screenshot: Shree Balaji Provision Stores, ₹1,245, 27 Dec 2026, 7:40 PM',
      'Cancel',
      'Add',
    ],
  ],
  [
    'AlreadyInRose',
    AlreadyInRose,
    [
      'Already in Rose',
      'The bank’s SMS brought this payment. The screenshot is now with it, and it still counts once.',
      'Blue Tokai Coffee, ₹480, Read from SMS, Today · 9:12 AM',
      `Added to this expense: ${COFFEE}. ${KEPT}`,
      'Undo',
      'Done',
    ],
  ],
  [
    'AlreadyRecorded',
    AlreadyRecorded,
    [
      'Already recorded?',
      'This screenshot: Blue Tokai Coffee, ₹480, 28 Dec, 9:12 AM',
      'In Rose: Coffee with Anjali, ₹480, 28 Dec, Typed in',
      'Same expense keeps “Coffee with Anjali” under Food & dining, and adds the screenshot to it.',
      'Add as new',
      'Same expense',
    ],
  ],
  [
    'NoAmount',
    NoAmount,
    [
      'How much was it?',
      'Rose couldn’t read the amount. The rest is filled in.',
      'Amount in rupees',
      'Blue Tokai Coffee',
      'Mon, 28 Dec 2026 · 9:12 AM',
      'Category, Food & dining, Your usual for this merchant',
      'Your screenshot: Blue Tokai Coffee, 28 Dec 2026, 9:12 AM',
      'Cancel',
      'Add',
    ],
  ],
  [
    'Failed',
    Failed,
    [
      'Nothing to add',
      'This payment failed, so Rose didn’t count it. The screenshot wasn’t kept.',
      `Read from this screenshot: ${COFFEE}, Failed`,
      'Add anyway',
      'Close',
    ],
  ],
])('%s says what happened first, then the rest in order', async (_, Story, stops) => {
  await render(<Story />)
  expect(heard()).toEqual(stops)
})

it.each([
  [
    'a payment that is pending',
    Pending,
    'This payment is still pending, so Rose didn’t count it. The screenshot wasn’t kept.',
  ],
  [
    'money that was received',
    Received,
    'This is money you received, so it isn’t an expense. The screenshot wasn’t kept.',
  ],
  [
    'an expense a statement brought',
    AlreadyInRoseFromStatement,
    'Your statement brought this payment. The screenshot is now with it, and it still counts once.',
  ],
  [
    'an expense the user typed',
    AlreadyInRoseTyped,
    'You typed this payment in. The screenshot is now with it, and it still counts once.',
  ],
  [
    'an expense that a screenshot brought',
    AlreadyInRoseFromScreenshot,
    'An earlier screenshot brought this payment. This one is now with it, and it still counts once.',
  ],
])('explains %s', async (_, Story, why) => {
  await render(<Story />)
  expect(screen.getByText(why)).toBeTruthy()
})

it('has no Undo where nothing changed, and does not say that this image is kept', async () => {
  await render(<AlreadyInRoseUnchanged />)
  expect(heard()).toEqual([
    'Already in Rose',
    'This payment has a screenshot already, so nothing changed. It still counts once.',
    // A screenshot tells the time.
    'Blue Tokai Coffee, ₹480, Read from screenshot, Today · 9:12 AM',
    `Read from this screenshot: ${COFFEE}`,
    'Done',
  ])
})

it('tells the day only of an expense that has no time', async () => {
  await render(<AlreadyInRoseTyped />)
  expect(screen.getByLabelText('Coffee with Anjali, ₹480, Typed in, Today')).toBeTruthy()
})

it.each([
  ['no payment', NoPayment, 'Rose found no payment in this image. The image wasn’t kept.'],
  [
    'an image it can’t read',
    Unreadable,
    'Rose couldn’t read this image, so it wasn’t kept. Try sharing the payment again.',
  ],
])('has only Close for %s: there is nothing to add anyway', async (_, Story, why) => {
  await render(<Story />)
  expect(heard()).toEqual(['Nothing to add', why, 'Close'])
})

it.each([
  ['Failed', Failed],
  ['Pending', Pending],
  ['Received', Received],
])('marks only the words that told it: %s', async (_, Story) => {
  await render(<Story />)
  expect(screen.getByTestId('screenshot-read-part-mark-status')).toBeTruthy()
  expect(screen.queryByTestId('screenshot-read-part-mark-amount')).toBeNull()
})

// Every button is a callback of its own.
it.each([
  ['Cancel', 'onCancel', Reading],
  ['Undo', 'onUndo', Added],
  ['Done', 'onDone', Added],
  ['Category, Food & dining, Your usual for this merchant', 'onOpenCategories', Added],
  ['Yes, always use Balaji Stores', 'onRememberName', AddedNameOffer],
  ['Cancel', 'onCancel', Check],
  ['Add', 'onAdd', Check],
  ['Edit amount', 'onEditAmount', Check],
  ['All categories', 'onOpenCategories', Check],
  ['Undo', 'onUndo', AlreadyInRose],
  ['Done', 'onDone', AlreadyInRose],
  ['Add as new', 'onAddAsNew', AlreadyRecorded],
  ['Same expense', 'onSameExpense', AlreadyRecorded],
  ['Leave it deleted', 'onSameExpense', AlreadyRecordedDeleted],
  ['Add as new', 'onAddAsNew', AlreadyRecordedDeleted],
  ['Cancel', 'onCancel', NoAmount],
  ['Add anyway', 'onAddAnyway', Failed],
  ['Close', 'onClose', Failed],
] as const)('%s calls %s, and nothing else', async (label, callback, Story) => {
  const callbacks = Object.fromEntries(
    Object.entries(Added.args)
      .filter(([, value]) => typeof value === 'function')
      .map(([name]) => [name, jest.fn()])
  )
  await render(<Story {...callbacks} />)
  await press(label)
  const called = Object.entries(callbacks).flatMap(([name, call]) => (call.mock.calls.length ? [name] : []))
  expect(called).toEqual([callback])
  expect(callbacks[callback]).toHaveBeenCalledTimes(1)
})

it('draws every button at least 44 dp high', async () => {
  for (const Story of [Reading, Added, Check, AlreadyInRose, AlreadyRecorded, NoAmount, Failed]) {
    await render(<Story />)
    for (const button of screen.getAllByRole('button')) {
      const { height, minHeight } = StyleSheet.flatten(button.props.style)
      expect(Number(height ?? minHeight)).toBeGreaterThanOrEqual(44)
    }
    await screen.unmount()
  }
})

it('draws the amount larger than any other text', async () => {
  for (const [Story, amount] of [
    [Added, '480'],
    [Check, '1,245'],
    [AddedLong, '1,11,111.50'],
  ] as const) {
    await render(<Story />)
    expect(screen.getByText(amount)).toHaveStyle({ fontSize: typography.amountLg.fontSize })
    await screen.unmount()
  }
  await render(<NoAmount />)
  expect(screen.getByLabelText('Amount in rupees')).toHaveStyle({ fontSize: typography.amountLg.fontSize })
})

it('gives long values the lines they need', async () => {
  await render(<AddedLong />)
  expect(screen.getByText(LONG_MERCHANT).props.numberOfLines).toBeUndefined()
  expect(screen.getByText(/^Weekend trips/).props.numberOfLines).toBeUndefined()
  await screen.unmount()

  await render(<AlreadyInRoseFromStatement />)
  expect(screen.getByText(LONG_MERCHANT, { includeHiddenElements: true }).props.numberOfLines).toBe(0)
  // A statement has no time.
  expect(screen.getByLabelText(`${LONG_MERCHANT}, ₹1,11,111.50, Read from statement, Yesterday`)).toBeTruthy()
})

describe('the offer to remember a name', () => {
  const YES = 'Yes, always use Balaji Stores'

  it.each([
    ['remembered', AddedNameRemembered, 'Rose now uses Balaji Stores for Shree Balaji Provision Stores.'],
    [
      'not remembered',
      AddedNameNotRemembered,
      'Rose didn’t remember Shree Balaji Provision Stores. Your merchants have changed meanwhile.',
    ],
  ])('says after Yes that it is %s, with no button left', async (_, Story, line) => {
    await render(<AddedNameOffer />)
    await screen.rerender(<Story />)
    // The text that was there says it: its live region has TalkBack read it.
    expect(screen.getByTestId('screenshot-name-offer')).toHaveTextContent(line)
    expect(screen.getByTestId('screenshot-name-offer').props.accessibilityLiveRegion).toBe('polite')
    expect(screen.queryByRole('button', { name: YES })).toBeNull()
    expect(actions()).toEqual(['Undo', 'Done'])
  })

  it('is no second filled button, and has room for a finger and for long names', async () => {
    await render(<AddedNameOfferLong />)
    const button = screen.getByTestId('screenshot-remember-name')
    const { backgroundColor, height } = StyleSheet.flatten(button.props.style)
    expect(backgroundColor).toBe(light.colors.actionSecondaryBg)
    const { top, bottom } = button.props.hitSlop
    expect(Number(height) + top + bottom).toBeGreaterThanOrEqual(44)
    expect(screen.getByTestId('screenshot-name-offer').props.numberOfLines).toBeUndefined()
  })

  it('and Undo are off while Yes is saved', async () => {
    await render(<AddedNameOffer isSaving />)
    expect(screen.getByRole('button', { name: YES })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Done' })).toBeEnabled()
  })

  it('does not take the second tap of a double tap on Add', async () => {
    const onRememberName = jest.fn()
    await render(<Check onRememberName={onRememberName} />)
    await screen.rerender(
      <Check
        onRememberName={onRememberName}
        state={AddedNameOffer.args.state}
      />
    )
    await press(YES)
    expect(onRememberName).not.toHaveBeenCalled()
    await pause()
    await press(YES)
    expect(onRememberName).toHaveBeenCalledTimes(1)
  })
})

describe('Check and add', () => {
  const state = Check.args.state as CheckState

  it('adds with no category picked, and says which one is', async () => {
    const onSelectCategory = jest.fn()
    await render(<Check onSelectCategory={onSelectCategory} />)
    expect(screen.getByRole('button', { name: 'Add' })).toBeEnabled()
    await press('Groceries')
    expect(onSelectCategory).toHaveBeenCalledWith(2)

    await screen.rerender(
      <Check
        onSelectCategory={onSelectCategory}
        state={{ ...state, categoryId: 2 }}
      />
    )
    expect(screen.getByRole('button', { name: 'Groceries' })).toBeSelected()
  })

  it('names a merchant Rose knows without a word about it, and gives back what is typed', async () => {
    const onChangeMerchant = jest.fn()
    await render(<CheckLong onChangeMerchant={onChangeMerchant} />)
    const field = screen.getByLabelText('Merchant')
    expect(field.props.value).toBe(LONG_MERCHANT)
    expect(field.props.multiline).toBe(true)
    await fireEvent.changeText(field, 'Lakshmi Stores')
    await fireEvent.changeText(field, 'Lakshmi \nStores')
    expect(onChangeMerchant.mock.calls).toEqual([['Lakshmi Stores'], ['Lakshmi Stores']])
  })

  it('puts the focus in that field, with TalkBack on too: the pencil that had it is gone', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true)
    const sheet = (isEditingAmount: boolean) => (
      <Check
        testOnly_noKeyboard={false}
        state={{ ...state, isEditingAmount }}
      />
    )
    await render(sheet(false))
    await screen.rerender(sheet(true))
    expect(screen.getByLabelText('Amount in rupees').props.autoFocus).toBe(true)
    jest.mocked(AccessibilityInfo.isScreenReaderEnabled).mockResolvedValue(false)
  })

  it('says which date the expense gets when none was read, and can still add it', async () => {
    await render(<CheckNoDate />)
    expect(screen.getByText('Rose couldn’t read the date, so it will be today’s.')).toBeTruthy()
    expect(screen.queryByText(/27 Dec/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Add' })).toBeEnabled()
  })

  it('has a field for the amount after the pencil, and no Add without an amount', async () => {
    const onChangeAmount = jest.fn()
    await render(<CheckEditingAmount onChangeAmount={onChangeAmount} />)
    expect(screen.queryByRole('button', { name: 'Edit amount' })).toBeNull()
    await fireEvent.changeText(screen.getByLabelText('Amount in rupees'), '1,300')
    expect(onChangeAmount).toHaveBeenCalledWith('1300')

    await screen.rerender(<CheckEditingAmount state={{ ...state, isEditingAmount: true, amount: '' }} />)
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled()
  })
})

describe('How much was it?', () => {
  const state = NoAmount.args.state as NoAmountState

  it.each([
    ['', false],
    ['0.', false],
    ['0.50', true],
    ['480', true],
  ])('with "%s" typed, Add is on: %s', async (amount, isOn) => {
    const onAdd = jest.fn()
    await render(
      <NoAmount
        state={{ ...state, amount }}
        onAdd={onAdd}
      />
    )
    await press('Add')
    expect(onAdd).toHaveBeenCalledTimes(isOn ? 1 : 0)
  })

  it('does not say that the rest is filled in when the merchant is not', async () => {
    await render(<NoAmountNoMerchant />)
    expect(screen.getByText('Rose couldn’t read the amount.')).toBeTruthy()
    expect(screen.queryByTestId('screenshot-merchant-name')).toBeNull()
    expect(screen.getByRole('button', { name: 'Category, Uncategorized' })).toBeTruthy()
  })

  it('does not say that the rest is filled in when the date is not', async () => {
    await render(<NoAmount state={{ ...state, date: null }} />)
    expect(screen.getByText('Rose couldn’t read the amount.')).toBeTruthy()
    expect(screen.getByText('Rose couldn’t read the date, so it will be today’s.')).toBeTruthy()
  })

  it('opens the keyboard at once, but not with TalkBack on, which has to say the question first', async () => {
    const sheet = (kind: 'reading' | 'no-amount') => (
      <NoAmount
        testOnly_noKeyboard={false}
        state={kind === 'reading' ? { kind } : state}
      />
    )
    await render(sheet('reading'))
    await screen.rerender(sheet('no-amount'))
    expect(screen.getByLabelText('Amount in rupees').props.autoFocus).toBe(true)
    await screen.unmount()

    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true)
    await render(sheet('reading'))
    await screen.rerender(sheet('no-amount'))
    expect(screen.getByLabelText('Amount in rupees').props.autoFocus).toBe(false)
    jest.mocked(AccessibilityInfo.isScreenReaderEnabled).mockResolvedValue(false)
  })
})

it('saves once: what saves is off while a save is under way, and Cancel is not', async () => {
  await render(<Saving />)
  expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled()
  await screen.unmount()
  await render(<AlreadyRecorded isSaving />)
  expect(screen.getByRole('button', { name: 'Same expense' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Add as new' })).toBeDisabled()
})

it('says right under the title that it could not be saved, and Add is on again', async () => {
  await render(<CouldNotSave />)
  expect(heard().slice(0, 3)).toEqual([
    'Check and add',
    'Couldn’t save it. Try again.',
    '₹1,245, Shree Balaji Provision Stores',
  ])
  expect(screen.getByTestId('screenshot-problem').props.accessibilityLiveRegion).toBe('polite')
  expect(screen.getByRole('button', { name: 'Add' })).toBeEnabled()
})

it('compares one without a date', async () => {
  await render(<AlreadyRecordedNoDate />)
  expect(screen.getByLabelText('This screenshot: Blue Tokai Coffee, ₹480, No date')).toBeTruthy()
})

it('does not promise to add the screenshot to an expense that has one', async () => {
  const state = AlreadyRecorded.args.state as AlreadyRecordedState
  await render(<AlreadyRecorded state={{ ...state, recorded: { ...state.recorded, hasScreenshot: true } }} />)
  expect(screen.getByTestId('screenshot-same-line')).toHaveTextContent(
    'Same expense leaves it as it is, with the screenshot it has.'
  )
})

it('asks about a deleted expense in its own words, and adding is the main answer', async () => {
  await render(<AlreadyRecordedDeleted />)
  expect(screen.getByLabelText('Deleted in Rose: Coffee with Anjali, ₹480, 28 Dec, Typed in')).toBeTruthy()
  expect(screen.queryByTestId('screenshot-same-line')).toBeNull()
  expect(actions()).toEqual(['Leave it deleted', 'Add as new'])
})

describe('a tap meant for the buttons that were there before', () => {
  it('gives no answer, and one after it does', async () => {
    const onCancel = jest.fn()
    const onUndo = jest.fn()
    await render(<Reading onCancel={onCancel} />)
    await screen.rerender(
      <Reading
        onCancel={onCancel}
        onUndo={onUndo}
        state={Added.args.state}
      />
    )
    await press('Undo')
    expect(onUndo).not.toHaveBeenCalled()
    await pause()
    await press('Undo')
    expect(onUndo).toHaveBeenCalledTimes(1)
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('counts another expense that may be the same as another question', async () => {
    const onSameExpense = jest.fn()
    const state = AlreadyRecorded.args.state as AlreadyRecordedState
    await render(<AlreadyRecorded onSameExpense={onSameExpense} />)
    await screen.rerender(
      <AlreadyRecorded
        onSameExpense={onSameExpense}
        state={{ ...state, recorded: { ...state.recorded, id: 72 } }}
      />
    )
    await press('Same expense')
    expect(onSameExpense).not.toHaveBeenCalled()
  })

  it('does not hold a tap back while only an amount is typed', async () => {
    const onAdd = jest.fn()
    const state = NoAmount.args.state as NoAmountState
    await render(<NoAmount onAdd={onAdd} />)
    await screen.rerender(
      <NoAmount
        onAdd={onAdd}
        state={{ ...state, amount: '4' }}
      />
    )
    await press('Add')
    expect(onAdd).toHaveBeenCalledTimes(1)
  })
})

it('stays until the user closes it', async () => {
  jest.useFakeTimers()
  try {
    const onClose = jest.fn()
    await render(<Added onClose={onClose} />)
    await act(async () => jest.advanceTimersByTime(60_000))
    expect(screen.getByRole('header', { name: 'Added' })).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
  } finally {
    jest.useRealTimers()
  }
})

it('goes from Reading to each result in the gallery, and says how it was closed', async () => {
  jest.useFakeTimers()
  const pass = (time: number) => act(async () => jest.advanceTimersByTime(time))
  const later = () => pass(TAP_PAUSE)
  const read = async () => {
    await pass(3000)
    await later()
  }
  const last = () => screen.getByTestId('screenshot-story-last', { includeHiddenElements: true })
  try {
    await render(<Playground />)
    await press('One that may be in Rose')
    expect(screen.getByRole('header', { name: 'Reading the screenshot' })).toBeTruthy()
    await read()
    await press('Add as new')
    await later()
    await press('Add')
    await later()
    await press('Done')
    expect(last()).toHaveTextContent('Done')

    // A read that was cancelled brings nothing later.
    await press('A failed one')
    await later()
    await press('Cancel')
    await read()
    expect(last()).toHaveTextContent('Cancelled')
    expect(screen.queryByText('Nothing to add')).toBeNull()
  } finally {
    jest.useRealTimers()
  }
})

describe('one of several screenshots shared at once', () => {
  it('says which one it is before the title, and TalkBack reads it first', async () => {
    await render(<SecondOfFour />)

    expect(heard().slice(0, 2)).toEqual(['Screenshot 2 of 4', 'Added'])
    expect(screen.getByRole('header', { name: 'Screenshot 2 of 4' })).toBeTruthy()
  })

  it('says on the first of more than ten that only ten are read', async () => {
    await render(<FirstOfMany />)

    expect(heard().slice(0, 3)).toEqual(['Screenshot 1 of 10', 'Check and add', 'Only the first 10 of 14 are read.'])
  })

  it('has no label for one image shared alone, as before', async () => {
    await render(<Added place={{ position: 1, count: 1, shared: 1 }} />)

    expect(heard()[0]).toBe('Added')
    expect(screen.queryByText(/Screenshot \d of/)).toBeNull()
  })
})
