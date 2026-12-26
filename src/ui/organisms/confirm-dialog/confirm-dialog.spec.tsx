import { getByHostType, getIcon } from '@/test-utils/host-queries'
import { light } from '@/theme/light'
import { paragraphLineHeight, typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen, within } from '@testing-library/react-native'
import { Info, Trash2, Undo2 } from 'lucide-react-native'
import { AccessibilityInfo, StyleSheet } from 'react-native'
import { ConfirmDialog, type ConfirmDialogProps } from './confirm-dialog'
import * as stories from './confirm-dialog.stories'

const { Playground, Destructive, Plain, OverSheet } = composeStories(stories)

const { colors, radius, elevation } = light

const TITLE = 'Delete expense?'
const MESSAGE = 'Delete this expense of ₹560 from SUNRISE DAIRY? It comes off your totals straight away.'

async function renderDialog(props: Partial<ConfirmDialogProps> = {}) {
  const onClose = jest.fn()
  const onConfirm = jest.fn()
  await render(
    <ConfirmDialog
      testID='dialog'
      visible
      onClose={onClose}
      onConfirm={onConfirm}
      title={TITLE}
      message={MESSAGE}
      confirmLabel='Delete'
      destructive
      {...props}
    />
  )
  return { onClose, onConfirm }
}

describe('ConfirmDialog', () => {
  it('shows the title, the text, Cancel and the confirm button when visible', async () => {
    await renderDialog()

    expect(screen.getByText(TITLE)).toBeTruthy()
    expect(screen.getByText(MESSAGE)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeTruthy()
  })

  it('gives the buttons test IDs from its own', async () => {
    await renderDialog()

    expect(screen.getByTestId('dialog-cancel')).toHaveTextContent('Cancel')
    expect(screen.getByTestId('dialog-confirm')).toHaveTextContent('Delete')
  })

  it('scrolls the title and the text, and keeps the buttons outside, so that no name can push them off the screen', async () => {
    await renderDialog({ testID: 'dialog' })
    const text = within(screen.getByTestId('dialog-text'))

    expect(text.getByText(TITLE)).toBeTruthy()
    expect(text.getByText(MESSAGE)).toBeTruthy()
    expect(text.queryByTestId('dialog-cancel')).toBeNull()
    expect(text.queryByTestId('dialog-confirm')).toBeNull()
    for (const part of ['dialog', 'dialog-text']) {
      expect(StyleSheet.flatten(screen.getByTestId(part).props.style).flexShrink).toBe(1)
    }
  })

  it('shows nothing when not visible', async () => {
    await renderDialog({ visible: false })

    expect(screen.queryByText(TITLE)).toBeNull()
  })

  it('confirms only with the confirm button', async () => {
    const { onClose, onConfirm } = await renderDialog()

    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))

    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes without confirming on Cancel, a scrim tap and the Android back button', async () => {
    const { onClose, onConfirm } = await renderDialog()

    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))
    await fireEvent.press(screen.getByTestId('dialog-layer-scrim', { includeHiddenElements: true }))
    await fireEvent(getByHostType('Modal'), 'requestClose')

    expect(onClose).toHaveBeenCalledTimes(3)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('sits in the middle of the screen, on surface2 with radius.lg, elevation.dialog, padding 22 20 18', async () => {
    await renderDialog()

    expect(StyleSheet.flatten(screen.getByTestId('dialog-layer-content').props.style)).toMatchObject({
      justifyContent: 'center',
      paddingHorizontal: 24,
    })
    expect(StyleSheet.flatten(screen.getByTestId('dialog').props.style)).toMatchObject({
      paddingTop: 22,
      paddingHorizontal: 20,
      paddingBottom: 18,
      borderRadius: radius.lg,
      backgroundColor: colors.surface2,
      boxShadow: elevation.dialog.boxShadow,
    })
    // The part that scrolls gives back what it takes of the padding.
    const { marginTop, marginRight } = StyleSheet.flatten(screen.getByTestId('dialog-text').props.style)
    expect(StyleSheet.flatten(screen.getByTestId('dialog-text').props.contentContainerStyle)).toMatchObject({
      paddingTop: -marginTop,
      paddingRight: -marginRight,
    })
  })

  it('draws the title in headingSm and the text as a body paragraph in textMuted', async () => {
    await renderDialog()

    expect(StyleSheet.flatten(screen.getByText(TITLE).props.style)).toMatchObject({
      fontSize: typography.headingSm.fontSize,
      color: colors.textPrimary,
    })
    expect(StyleSheet.flatten(screen.getByText(MESSAGE).props.style)).toMatchObject({
      fontSize: typography.body.fontSize,
      lineHeight: Math.round(typography.body.fontSize * paragraphLineHeight),
      color: colors.textMuted,
      marginTop: 8,
    })
  })

  it('makes a destructive confirm button solid actionDangerBg, with a bin on a danger tile', async () => {
    await renderDialog()

    expect(StyleSheet.flatten(screen.getByRole('button', { name: 'Delete' }).props.style)).toMatchObject({
      backgroundColor: colors.actionDangerBg,
    })
    expect(StyleSheet.flatten(screen.getByRole('button', { name: 'Cancel' }).props.style)).toMatchObject({
      backgroundColor: colors.actionSecondaryBg,
    })
    expect(getIcon(Trash2, screen.getByTestId('dialog')).props.stroke).toBe(colors.dangerIcon)
    expect(StyleSheet.flatten(screen.getByTestId('dialog-tile').props.style)).toMatchObject({
      width: 40,
      height: 40,
      borderRadius: radius.tile,
      backgroundColor: colors.dangerFill,
    })
  })

  it('makes a plain confirm button primary, with an info mark on a brand tile', async () => {
    await renderDialog({ destructive: false, confirmLabel: 'Skip tour' })

    expect(StyleSheet.flatten(screen.getByRole('button', { name: 'Skip tour' }).props.style)).toMatchObject({
      backgroundColor: colors.actionPrimaryBg,
    })
    expect(getIcon(Info, screen.getByTestId('dialog')).props.stroke).toBe(colors.brandLink)
    expect(StyleSheet.flatten(screen.getByTestId('dialog-tile').props.style)).toMatchObject({
      backgroundColor: colors.surfaceSelected,
    })
  })

  it('leaves the tile out when icon is null', async () => {
    await renderDialog({ destructive: false, icon: null })

    expect(screen.queryByTestId('dialog-tile')).toBeNull()
    expect(screen.getByText(TITLE)).toBeTruthy()
  })

  it('takes an icon and a Cancel label of its own', async () => {
    await renderDialog({ icon: Undo2, cancelLabel: 'Keep it' })

    expect(getIcon(Undo2, screen.getByTestId('dialog'))).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Keep it' })).toBeTruthy()
  })

  it('reads the title and the text as one header, and moves TalkBack to it when shown', async () => {
    const send = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {})
    await renderDialog()

    const heading = screen.getByRole('header', { name: `${TITLE} ${MESSAGE}` })
    await fireEvent(getByHostType('Modal'), 'show')

    expect(heading.props.accessible).toBe(true)
    expect(send).toHaveBeenCalledTimes(1)
    expect(send).toHaveBeenCalledWith(expect.anything(), 'focus')
    send.mockRestore()
  })

  // On the device TalkBack starts on the first element of the dialog's window. That was the scrim
  // ("Close"), so TalkBack read "Close, button" instead of the question.
  it('gives TalkBack the header first: the scrim is hidden, and only the header and the two buttons remain', async () => {
    await renderDialog()

    // The elements TalkBack can reach, in tree order.
    const elements = screen.container.queryAll(
      (node) => node.props.accessible === true || !!node.props.accessibilityRole
    )
    expect(elements.map((node) => node.props.accessibilityRole)).toEqual(['header', 'button', 'button'])
    expect(elements[0].props.accessibilityLabel).toBe(`${TITLE} ${MESSAGE}`)
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeTruthy()
  })

  it('renders the stories, and opens and closes them', async () => {
    await render(<Playground />)
    await fireEvent.press(screen.getByRole('button', { name: 'Open the dialog' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))
    expect(screen.getByText('Last closed: Delete')).toBeTruthy()

    await render(<Destructive />)
    await fireEvent.press(screen.getByRole('button', { name: 'Undo import (53)' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByText('Last closed: Cancel, scrim or Back')).toBeTruthy()

    await render(<Plain />)
    await fireEvent.press(screen.getByRole('button', { name: 'Plain dialog, no icon' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Skip tour' }))
    expect(screen.getByText('Last closed: Skip tour')).toBeTruthy()
  })

  it('closes only itself when asked from an open BottomSheet, and both on confirm (OverSheet story)', async () => {
    await render(<OverSheet />)
    await fireEvent.press(screen.getByRole('button', { name: 'Open the expense sheet' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Delete expense' }))

    await fireEvent(getByHostType('Modal'), 'requestClose')
    // The caption is behind the open sheet, so it is among the hidden elements.
    expect(
      screen.getByText('Last: dialog closed (Cancel, scrim or Back); the sheet stays', { includeHiddenElements: true })
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Delete expense' })).toBeTruthy()

    await fireEvent.press(screen.getByRole('button', { name: 'Delete expense' }))
    // The test tree has no windows: the dialog's Modal is a sibling of the sheet's content, which is
    // marked accessibilityViewIsModal, so the query treats the dialog as hidden. On the device the Modal
    // is a window of its own, above the sheet, and TalkBack reaches it.
    await fireEvent.press(screen.getByText('Delete', { includeHiddenElements: true }))
    expect(screen.getByText('Last: Delete: dialog and sheet closed')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Delete expense' })).toBeNull()
  })
})
