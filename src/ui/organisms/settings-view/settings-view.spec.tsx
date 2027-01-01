import { getByHostType, getIcon } from '@/test-utils/host-queries'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { RotateCcw, TriangleAlert } from 'lucide-react-native'
import type { TestInstance } from 'test-renderer'
import { PRIVACY_NOTE } from './settings-view'
import * as stories from './settings-view.stories'

const {
  Playground,
  DarkChosen,
  ExtraDarkChosen,
  SystemChosen,
  SmsOn,
  SmsOff,
  End,
  Loading,
  NothingYet,
  LargeNarrow,
  ResetDialog,
  NoReceiptsYet,
  OneReceipt,
  ManyReceiptsNarrow,
  ScanReminders,
  ScanReminderRows,
  ScanReminderRowsNarrow,
} = composeStories(stories)

function rowLabels() {
  return screen.getAllByTestId(/^settings-(?!theme)[a-z-]+$/).flatMap((row) => row.props.accessibilityLabel ?? [])
}

/** The text an element draws, its children's included. */
function textOf(node: TestInstance | string): string {
  return typeof node === 'string' ? node : node.children.map(textOf).join('')
}

describe('SettingsView', () => {
  describe('Scan reminders', () => {
    const NBSP = '\u00A0'

    it('has no row when the prop is left out', async () => {
      await render(<SmsOn />)

      expect(screen.queryByTestId('settings-scan-reminders')).toBeNull()
      expect(screen.queryByText('Scan reminders')).toBeNull()
    })

    it('is the third row under Messages, after SMS access, and opens on a tap', async () => {
      const onPress = jest.fn()
      await render(<ScanReminders scanReminders={{ state: 'off', time: `9:00${NBSP}PM`, onPress }} />)
      const messages = rowLabels().filter((label) => /^(Message formats|SMS access|Scan reminders)/.test(label))

      expect(messages).toEqual([
        'Message formats, How each bank’s SMS is read, 3 to review',
        'SMS access, On · tap to manage in Android settings, On',
        'Scan reminders, A notification when a scan is due, Off',
      ])
      await fireEvent.press(screen.getByTestId('settings-scan-reminders'))
      expect(onPress).toHaveBeenCalledTimes(1)
    })

    it('says what is set in each state, and the time never breaks from its AM or PM', async () => {
      await render(<ScanReminderRows />)

      expect(screen.getAllByRole('button').map(({ props }) => props.accessibilityLabel)).toEqual([
        'Scan reminders, A notification when a scan is due, Off',
        `Scan reminders, After 3 days without a scan, around 9:00${NBSP}PM, On`,
        `Scan reminders, Every day, around 9:00${NBSP}PM, On`,
        'Scan reminders, Android is blocking Rose’s notifications, Blocked',
        'Scan reminders, Waiting for SMS access, Paused',
      ])
    })

    it('renders the states 360 dp wide', async () => {
      await render(<ScanReminderRowsNarrow />)

      expect(screen.getAllByText('Scan reminders')).toHaveLength(5)
    })
  })

  it('has the groups of 12, top to bottom', async () => {
    await render(<SmsOn />)

    expect(screen.getAllByRole('header').map(textOf)).toEqual([
      'Settings',
      'Appearance',
      'Spending',
      'Messages',
      'Statements',
      'Help',
      'Privacy',
      'Danger zone',
    ])
  })

  it('marks the chosen theme or System, and asks for the one that is tapped', async () => {
    const onTheme = jest.fn()
    const isMarked = (theme: string) => screen.getByTestId(`settings-theme-${theme}`).props.accessibilityState.checked
    const { rerender } = await render(<SmsOn onTheme={onTheme} />)
    expect(['light', 'dark', 'extraDark'].map(isMarked)).toEqual([true, false, false])

    await fireEvent.press(screen.getByTestId('settings-theme-extraDark'))
    expect(onTheme).toHaveBeenCalledWith('extraDark')

    await rerender(<DarkChosen />)
    expect(['light', 'dark', 'extraDark'].map(isMarked)).toEqual([false, true, false])
    await rerender(<ExtraDarkChosen />)
    expect(['light', 'dark', 'extraDark'].map(isMarked)).toEqual([false, false, true])
    await rerender(<SystemChosen />)
    expect(['system', 'light', 'dark', 'extraDark'].map(isMarked)).toEqual([true, false, false, false])
  })

  it('has a row for each setting, with its state (12)', async () => {
    await render(<SmsOn />)

    expect(rowLabels()).toEqual([
      'Monthly budget, ₹60,000 · resets on the 1st',
      'Categories, 4 on your home strip · add your own',
      'Merchants, Set a category, rename or combine',
      'Receipts, 14 · kept with their expenses',
      'Message formats, How each bank’s SMS is read, 3 to review',
      'SMS access, On · tap to manage in Android settings, On',
      'Import a statement, Add expenses from an Excel or CSV statement',
      'Statement templates, Bank layouts Rose can read',
      'Past imports, 4 files · undo any of them',
      'Show onboarding again, Privacy, budget and categories',
      'Show the tour again, Two short tips on Home',
      'About Rose Wallet, Version 1.3.0',
      'Reset app, Delete every expense, format, category and setting',
    ])
  })

  it('says SMS access is off, and that typed expenses and imports still work (22)', async () => {
    await render(<SmsOff />)

    expect(
      screen.getByLabelText('SMS access, Off · tap to allow. Typed expenses and imports still work, Off')
    ).toBeTruthy()
  })

  it('shows the privacy note and the Reset app row in the danger tone', async () => {
    await render(<End />)

    expect(screen.getByText(PRIVACY_NOTE)).toBeTruthy()
    expect(getIcon(RotateCcw, screen.getByTestId('settings-reset'))).toBeTruthy()
    expect(screen.queryByTestId('settings-reset-chevron', { includeHiddenElements: true })).toBeNull()
  })

  it('leaves out what is not known yet', async () => {
    await render(<Loading />)

    expect(screen.getByLabelText('Categories')).toBeTruthy()
    expect(screen.getByLabelText('Message formats, How each bank’s SMS is read')).toBeTruthy()
    expect(screen.getByLabelText('SMS access')).toBeTruthy()
    expect(screen.getByLabelText('Past imports')).toBeTruthy()
    expect(screen.getByLabelText('Receipts')).toBeTruthy()
  })

  it('offers to set a budget, and says nothing is imported or waiting', async () => {
    await render(<NothingYet />)

    expect(screen.getByLabelText('Monthly budget, Not set · tap to set one')).toBeTruthy()
    expect(screen.getByLabelText('Message formats, How each bank’s SMS is read')).toBeTruthy()
    expect(screen.getByLabelText('Past imports, None yet')).toBeTruthy()
  })

  it('shows one import and large numbers', async () => {
    await render(<LargeNarrow />)

    expect(screen.getByLabelText('Monthly budget, ₹9,99,99,999 · resets on the 1st')).toBeTruthy()
    expect(screen.getByLabelText('Message formats, How each bank’s SMS is read, 128 to review')).toBeTruthy()
    expect(screen.getByLabelText('Past imports, 1 file · undo it')).toBeTruthy()
  })

  it.each([
    ['settings-budget', 'onBudget'],
    ['settings-categories', 'onCategories'],
    ['settings-merchants', 'onMerchants'],
    ['settings-receipts', 'onReceipts'],
    ['settings-formats', 'onMessageFormats'],
    ['settings-sms', 'onSmsAccess'],
    ['settings-import', 'onImport'],
    ['settings-templates', 'onTemplates'],
    ['settings-past-imports', 'onPastImports'],
    ['settings-onboarding', 'onOnboarding'],
    ['settings-tour', 'onTour'],
    ['settings-about', 'onAbout'],
    ['settings-reset', 'onReset'],
  ])('%s calls %s', async (testID, callback) => {
    const onPress = jest.fn()
    await render(<SmsOn {...{ [callback]: onPress }} />)

    await fireEvent.press(screen.getByTestId(testID))

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['OneReceipt', OneReceipt, 'Receipts, 1 · kept with its expense'],
    ['NoReceiptsYet', NoReceiptsYet, 'Receipts, None yet · add one from an expense'],
    ['ManyReceiptsNarrow', ManyReceiptsNarrow, 'Receipts, 1,204 · kept with their expenses'],
  ])('has the receipts last under Spending: %s (98)', async (_, Story, label) => {
    await render(<Story />)

    expect(rowLabels()[2]).toMatch(/^Merchants/)
    expect(rowLabels()[3]).toBe(label)
  })

  it('goes back', async () => {
    const onBack = jest.fn()
    await render(<SmsOn onBack={onBack} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))

    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('asks before a reset, with the destructive button and the new wording (56)', async () => {
    await render(<ResetDialog />)

    expect(screen.getByText('Reset app?')).toBeTruthy()
    expect(
      screen.getByText(
        'This deletes all your data on this phone: transactions with their screenshots and receipts, message formats, categories and settings. It can’t be undone.'
      )
    ).toBeTruthy()
    expect(getIcon(TriangleAlert, screen.getByTestId('reset-dialog-tile'))).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reset' })).toBeTruthy()
  })

  it('resets only with the Reset button; Cancel, the scrim and Back close the dialog', async () => {
    const onCloseReset = jest.fn()
    const onConfirmReset = jest.fn()
    await render(
      <ResetDialog
        onCloseReset={onCloseReset}
        onConfirmReset={onConfirmReset}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))
    await fireEvent.press(screen.getByTestId('reset-dialog-layer-scrim', { includeHiddenElements: true }))
    await fireEvent(getByHostType('Modal'), 'requestClose')
    expect(onCloseReset).toHaveBeenCalledTimes(3)
    expect(onConfirmReset).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByRole('button', { name: 'Reset' }))
    expect(onConfirmReset).toHaveBeenCalledTimes(1)
  })

  it('shows no dialog until asked', async () => {
    await render(<Playground />)

    expect(screen.queryByText('Reset app?')).toBeNull()
  })
})
