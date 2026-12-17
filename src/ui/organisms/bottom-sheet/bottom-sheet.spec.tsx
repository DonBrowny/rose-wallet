import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Modal, StyleSheet, Text } from 'react-native'
import { BottomSheet, type BottomSheetProps } from './bottom-sheet'
import * as stories from './bottom-sheet.stories'

const { Playground, AddExpense, WithKeyboard, WithTitle, Forms } = composeStories(stories)

const { colors, radius } = light

function renderSheet(props: Partial<BottomSheetProps> = {}) {
  const onClose = jest.fn()
  render(
    <BottomSheet
      testID='sheet'
      visible
      onClose={onClose}
      {...props}
    >
      <Text>Body</Text>
    </BottomSheet>
  )
  return { onClose }
}

describe('BottomSheet', () => {
  it('shows its label, title and body when visible', () => {
    renderSheet({ label: 'August budget', title: 'Move to a category' })

    expect(screen.getByText('August budget')).toBeTruthy()
    expect(screen.getByText('Move to a category')).toBeTruthy()
    expect(screen.getByText('Body')).toBeTruthy()
    expect(screen.getAllByRole('header')).toHaveLength(2)
  })

  it('shows nothing when not visible', () => {
    renderSheet({ visible: false })

    expect(screen.queryByText('Body')).toBeNull()
  })

  it('closes on a scrim tap and on the Android back button', () => {
    const { onClose } = renderSheet()

    fireEvent.press(screen.getByRole('button', { name: 'Close' }))
    fireEvent(screen.UNSAFE_getByType(Modal), 'requestClose')

    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('sits on surface2 with radius.xl top corners and padding 10 20 20', () => {
    renderSheet()

    expect(StyleSheet.flatten(screen.getByTestId('sheet').props.style)).toMatchObject({
      backgroundColor: colors.surface2,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      paddingTop: 10,
      paddingHorizontal: 20,
      // The bottom inset is 0 in Jest.
      paddingBottom: 20,
    })
  })

  it('sets the label in the label token, textSubtle, and the title in headingSm', () => {
    renderSheet({ label: 'Add an expense', title: 'Move to a category' })

    expect(StyleSheet.flatten(screen.getByText('Add an expense').props.style)).toMatchObject({
      fontSize: typography.label.fontSize,
      color: colors.textSubtle,
      marginBottom: 12,
    })
    expect(StyleSheet.flatten(screen.getByText('Move to a category').props.style)).toMatchObject({
      fontSize: typography.headingSm.fontSize,
    })
  })

  it('draws the action pair, and each button does its own thing', () => {
    const onCancel = jest.fn()
    const onSave = jest.fn()
    const { onClose } = renderSheet({
      actions: {
        secondary: { label: 'Cancel', onPress: onCancel },
        primary: { label: 'Save budget', onPress: onSave },
      },
    })

    fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))
    fireEvent.press(screen.getByRole('button', { name: 'Save budget' }))

    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('has no action pair unless given one', () => {
    renderSheet()

    expect(screen.getAllByRole('button')).toHaveLength(1) // the scrim
  })

  it('renders the stories, and opens and closes them', () => {
    render(<Playground />)
    fireEvent.press(screen.getByRole('button', { name: 'Open the sheet' }))
    fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByText('Last closed: Cancel')).toBeTruthy()

    render(<AddExpense />)
    fireEvent.press(screen.getByRole('button', { name: 'Add an expense' }))
    fireEvent.press(screen.getByRole('button', { name: 'Scan messages, 3 new bank alerts waiting' }))
    expect(screen.getByText('Last closed: an option')).toBeTruthy()

    render(<WithKeyboard />)
    fireEvent.press(screen.getByRole('button', { name: 'Edit the budget' }))
    expect(screen.getByText('Monthly budget')).toBeTruthy()

    render(<WithTitle />)
    fireEvent.press(screen.getByRole('button', { name: 'Recategorise' }))
    fireEvent(screen.UNSAFE_getByType(Modal), 'requestClose')
    expect(screen.getByText('Last closed: scrim or Back')).toBeTruthy()

    render(<Forms />)
    expect(screen.getByRole('button', { name: 'Add an expense' })).toBeTruthy()
  })
})
