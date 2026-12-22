import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet, TextInput } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import type { TemplateBuilderActions } from './template-builder-view'
import * as stories from './template-builder-view.stories'

const all = composeStories(stories)
const {
  Header,
  HeaderLong,
  DateFormatAnswered,
  Columns,
  RoleSheet,
  DateFormat,
  Amount,
  Preview,
  PreviewUnnamed,
  PreviewSaving,
  PreviewError,
} = all

function mockActions(): jest.Mocked<TemplateBuilderActions> {
  return {
    onSelectRow: jest.fn(),
    onNext: jest.fn(),
    onBack: jest.fn(),
    onLeave: jest.fn(),
    onAssignRole: jest.fn(),
    onChooseDateFormat: jest.fn(),
    onEditField: jest.fn(),
    onSave: jest.fn(),
  }
}

async function show(story: React.ReactElement) {
  await render(story, { wrapper: GestureHandlerRootView })
}

function isDisabled(testID: string): boolean {
  return screen.getByTestId(testID).props.accessibilityState?.disabled === true
}

describe('TemplateBuilderView', () => {
  it('waits on the header row step for a row to be tapped', async () => {
    const actions = mockActions()
    await show(<Header actions={actions} />)

    expect(screen.getByLabelText('Step 1 of 3 · Header row')).toBeTruthy()
    expect(screen.getByText('Which row names the columns?')).toBeTruthy()
    expect(screen.getByText('6 columns')).toBeTruthy()
    expect(isDisabled('builder-next')).toBe(true)

    await fireEvent.press(screen.getByTestId('builder-grid-row-5'))
    expect(actions.onSelectRow).toHaveBeenCalledWith(5)
    await fireEvent.press(screen.getByText('Choose another file'))
    expect(actions.onLeave).toHaveBeenCalled()
  })

  it('shows 20 rows of a long statement, then more on request', async () => {
    await show(<HeaderLong />)
    expect(screen.getByTestId('builder-grid-row-19')).toBeTruthy()
    expect(screen.queryByTestId('builder-grid-row-20')).toBeNull()

    await fireEvent.press(screen.getByText('Show more rows'))
    expect(screen.getByTestId('builder-grid-row-29')).toBeTruthy()
    expect(screen.queryByText('Show more rows')).toBeNull()
  })

  it('keeps the checklist in view, says what is missing above the buttons, and waits for it', async () => {
    const actions = mockActions()
    await show(<Columns actions={actions} />)

    expect(screen.getByLabelText('Step 2 of 3 · Columns')).toBeTruthy()
    expect(screen.getByTestId('builder-step-columns').props.stickyHeaderIndices).toEqual([2])
    expect(screen.getByTestId('builder-needs-money').props.accessibilityLabel).toBe(
      'Money in and out, not done, mark Credit, or one Amount'
    )
    expect(screen.getByText('Mark the credit column, or one Amount column.')).toBeTruthy()
    expect(isDisabled('builder-next')).toBe(true)
    expect(screen.getAllByText('Detected')).toHaveLength(4)

    await fireEvent.press(screen.getByTestId('builder-back'))
    expect(actions.onBack).toHaveBeenCalled()
  })

  it('marks a column from its role sheet, and changes nothing when the role stays', async () => {
    const actions = mockActions()
    await show(<Columns actions={actions} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Cr Amount: not used. Change' }))
    expect(screen.getByText('What is in “Cr Amount”?')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Date, Now on Posting Date · choosing it moves it here' })).toBeTruthy()
    await fireEvent.press(screen.getByTestId('builder-role-sheet-credit'))
    await fireEvent.press(screen.getByTestId('builder-role-sheet-done'))
    expect(actions.onAssignRole).toHaveBeenCalledWith(4, 'credit')

    await fireEvent.press(screen.getByRole('button', { name: 'Posting Date: Date. Change' }))
    await fireEvent.press(screen.getByTestId('builder-role-sheet-done'))
    expect(actions.onAssignRole).toHaveBeenCalledTimes(1)

    await fireEvent.press(screen.getByRole('button', { name: 'Posting Date: Date. Change' }))
    await fireEvent.press(screen.getByTestId('builder-role-sheet-none'))
    await fireEvent.press(screen.getByTestId('builder-role-sheet-done'))
    expect(actions.onAssignRole).toHaveBeenLastCalledWith(0, null)
  })

  it('opens with the role sheet of a column, for the gallery', async () => {
    await show(<RoleSheet />)
    expect(screen.getByText('What is in “Cr Amount”?')).toBeTruthy()
  })

  it('asks how the dates are written when the samples fit two formats', async () => {
    const actions = mockActions()
    await show(<DateFormat actions={actions} />)

    expect(screen.getByText('How are the dates written?')).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByTestId('builder-date-question').props.style)).toMatchObject({
      borderColor: light.colors.warningEdge,
    })
    expect(screen.getByText('Pick how the dates are written.')).toBeTruthy()
    expect(isDisabled('builder-next')).toBe(true)
    await fireEvent.press(screen.getByRole('radio', { name: 'Day first · 02-05-2026, is 2 May 2026' }))
    expect(actions.onChooseDateFormat).toHaveBeenCalledWith('dd-MM-yyyy')
  })

  it('goes on once the date question is answered', async () => {
    await show(<DateFormatAnswered />)
    expect(screen.getByRole('radio', { name: /^Day first/ }).props.accessibilityState).toMatchObject({ checked: true })
    expect(isDisabled('builder-next')).toBe(false)
    expect(screen.queryByTestId('builder-problem')).toBeNull()
  })

  it('asks what credits and debits end with in the one Amount column', async () => {
    const actions = mockActions()
    await show(<Amount actions={actions} />)

    expect(screen.getByText('One column holds money in and out. Tell Rose how to tell them apart.')).toBeTruthy()
    expect(screen.getByDisplayValue('Cr.')).toBeTruthy()
    expect(screen.getByText('Rows ending “Cr.” count as money in; everything else as money out.')).toBeTruthy()
    expect(isDisabled('builder-next')).toBe(false)
    await fireEvent.changeText(screen.getByDisplayValue('Dr.'), 'DR')
    expect(actions.onEditField).toHaveBeenCalledWith('drMarker', 'DR')
    await fireEvent.press(screen.getByTestId('builder-next'))
    expect(actions.onNext).toHaveBeenCalled()
  })

  it('previews the rows read, money in in the positive colour with a plus, and saves', async () => {
    const actions = mockActions()
    await show(<Preview actions={actions} />)

    expect(screen.getByLabelText('Step 3 of 3 · Check and name')).toBeTruthy()
    expect(screen.getByText('Rose read 4 transactions')).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByText('+₹42,000.00').props.style)).toMatchObject({
      color: light.colors.positiveText,
    })
    expect(screen.getByText('−₹180.00')).toBeTruthy()
    await fireEvent.changeText(screen.getByTestId('builder-name'), 'Savings')
    expect(actions.onEditField).toHaveBeenCalledWith('name', 'Savings')
    // The keyboard's Next on Name moves on to Bank
    const focus = jest.spyOn(TextInput.prototype as unknown as { focus: () => void }, 'focus')
    expect(screen.getByTestId('builder-name').props.returnKeyType).toBe('next')
    await fireEvent(screen.getByTestId('builder-name'), 'submitEditing')
    expect(focus).toHaveBeenCalledTimes(1)
    await fireEvent.press(screen.getByText('Save and import'))
    expect(actions.onSave).toHaveBeenCalled()
  })

  it('waits for a name and bank, and while saving', async () => {
    await show(<PreviewUnnamed />)
    expect(screen.getByText('Name the template and its bank.')).toBeTruthy()
    expect(isDisabled('builder-save')).toBe(true)

    await show(<PreviewSaving />)
    expect(screen.getByText('Saving…')).toBeTruthy()
    expect(isDisabled('builder-save')).toBe(true)
    expect(isDisabled('builder-back')).toBe(true)
  })

  it('says why the template cannot read the file, with Back as the one filled button', async () => {
    await show(<PreviewError />)

    expect(screen.getByText('This template can’t read the statement')).toBeTruthy()
    expect(screen.getByText('Row 3: Rose can’t read the amount.', { exact: false })).toBeTruthy()
    expect(isDisabled('builder-save')).toBe(true)
    expect(StyleSheet.flatten(screen.getByTestId('builder-back').props.style)).toMatchObject({
      backgroundColor: light.colors.actionPrimaryBg,
    })
  })

  it('renders every story', async () => {
    for (const Story of Object.values(all)) {
      await show(<Story />)
      expect(screen.getByTestId('builder')).toBeTruthy()
    }
  })
})
