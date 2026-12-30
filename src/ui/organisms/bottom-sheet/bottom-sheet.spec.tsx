import { getIcon, queryAllByHostType } from '@/test-utils/host-queries'
import { talkBackStops } from '@/test-utils/talkback'
import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { TextField } from '@/ui/atoms/text-field/text-field'
import { BottomSheetModal, type BottomSheetModalProps } from '@gorhom/bottom-sheet'
import { composeStories } from '@storybook/react'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Check } from 'lucide-react-native'
import { AccessibilityInfo, BackHandler, StyleSheet, Text } from 'react-native'
import { KeyboardEvents } from 'react-native-keyboard-controller'
import { UnistylesRuntime } from 'react-native-unistyles'
import { BottomSheet, type BottomSheetProps } from './bottom-sheet'
import * as stories from './bottom-sheet.stories'

const { Playground, AddExpense, WithKeyboard, WithTitle, Scrollable, Forms } = composeStories(stories)

const { colors, radius } = light

// The Android back button: calls the listeners from the last added, as React Native does, until one
// returns true. The listeners are caught from BackHandler.addEventListener.
let backListeners: Parameters<typeof BackHandler.addEventListener>[1][] = []

beforeEach(() => {
  backListeners = []
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, listener) => {
    backListeners.push(listener)
    return { remove: () => (backListeners = backListeners.filter((other) => other !== listener)) }
  })
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function pressBack() {
  // Each listener gets the back press event, as from React Native 0.88.
  const event = { type: 'hardwareBackPress', timeStamp: Date.now() }
  await act(() => {
    ;[...backListeners].reverse().some((listener) => listener(event))
  })
}

// The library's modal (Jest mock in jest-setup.js), the one mounted: a component with props and the modal's methods.
type MountedModal = BottomSheetModal & {
  props: BottomSheetModalProps
  setState: (state: { presented: boolean }, done?: () => void) => void
}

function sheetModal() {
  const modals = jest
    .requireMock<{ mountedBottomSheetModals: () => MountedModal[] }>('@gorhom/bottom-sheet')
    .mountedBottomSheetModals()
  expect(modals).toHaveLength(1)
  return modals[0]
}

// dismiss() is what a swipe down ends in.
async function swipeDown() {
  await act(() => {
    sheetModal().dismiss()
  })
}

// The keyboard events BottomSheet listens to (react-native-keyboard-controller's Jest mock catches the listeners).
async function keyboard(event: 'keyboardWillShow' | 'keyboardWillHide') {
  const calls = jest.mocked(KeyboardEvents.addListener).mock.calls.filter(([name]) => name === event)
  const listener = calls[calls.length - 1][1] as () => void
  await act(() => listener())
}

async function renderSheet(props: Partial<BottomSheetProps> = {}, body = <Text>Body</Text>) {
  const onClose = jest.fn()
  const view = await render(
    <BottomSheet
      testID='sheet'
      visible
      onClose={onClose}
      {...props}
    >
      {body}
    </BottomSheet>
  )
  return { onClose, ...view }
}

describe('BottomSheet', () => {
  it('shows its label, title and body when visible', async () => {
    await renderSheet({ label: 'August budget', title: 'Move to a category' })

    expect(screen.getByText('August budget')).toBeTruthy()
    expect(screen.getByText('Move to a category')).toBeTruthy()
    expect(screen.getByText('Body')).toBeTruthy()
    expect(screen.getAllByRole('header')).toHaveLength(2)
  })

  // A gorhom sheet is not a window of its own: TalkBack's focus would stay on the hidden button that
  // opened it. Once the sheet is up (onChange to index 0), focus moves to its first heading.
  describe('TalkBack focus', () => {
    // The words of a native Text (Jest's mock keeps its props), through Text's context provider.
    function wordsOf(node: unknown): string {
      if (typeof node === 'string') return node
      if (Array.isArray(node)) return node.map(wordsOf).join('')
      const children = (node as { props?: { children?: unknown } } | null)?.props?.children
      return children === undefined ? '' : wordsOf(children)
    }

    // The texts whose native views were sent a focus event, in order.
    function focusedTexts() {
      return jest
        .mocked(AccessibilityInfo.sendAccessibilityEvent)
        .mock.calls.filter(([, type]) => type === 'focus')
        .map(([target]) => wordsOf(target))
    }

    beforeEach(() => {
      jest
        .spyOn(AccessibilityInfo, 'sendAccessibilityEvent')
        .mockImplementation(() => {})
        .mockClear()
    })

    it('moves to the label once the sheet is up', async () => {
      await renderSheet({ label: 'August budget', title: 'Move to a category' })

      expect(focusedTexts()).toEqual(['August budget'])
    })

    it('stays on the label when there are words at the end of its line', async () => {
      await renderSheet({ label: 'Add a receipt', labelEnd: 'Up to 50 MB each' })

      expect(screen.getByRole('header', { name: 'Add a receipt' })).toBeTruthy()
      expect(screen.getByText('Up to 50 MB each')).toBeTruthy()
      expect(focusedTexts()).toEqual(['Add a receipt'])
    })

    it('moves to the title when there is no label', async () => {
      await renderSheet({ title: 'Move to a category' })

      expect(focusedTexts()).toEqual(['Move to a category'])
    })

    it('moves once per opening, not on each later snap (the keyboard moves the sheet)', async () => {
      await renderSheet({ label: 'August budget' })
      await act(() => sheetModal().props.onChange!(0, 0, 0))

      expect(focusedTexts()).toEqual(['August budget'])
    })

    it('moves to a new title while the sheet is open, and not when only its content changes', async () => {
      const { rerender, onClose } = await renderSheet({ title: 'Reading the screenshot' })
      const sheet = (title: string, body: string) => (
        <BottomSheet
          testID='sheet'
          visible
          onClose={onClose}
          title={title}
          titleIcon={title === 'Added' ? Check : undefined}
        >
          <Text>{body}</Text>
        </BottomSheet>
      )
      await rerender(sheet('Reading the screenshot', 'Almost there'))
      expect(focusedTexts()).toEqual(['Reading the screenshot'])
      await rerender(sheet('Added', '₹480'))
      expect(focusedTexts()).toEqual(['Reading the screenshot', 'Added'])
    })

    it('moves again when the sheet opens again', async () => {
      const { rerender, onClose } = await renderSheet({ label: 'August budget' })
      const sheet = (visible: boolean) => (
        <BottomSheet
          testID='sheet'
          visible={visible}
          onClose={onClose}
          label='August budget'
        >
          <Text>Body</Text>
        </BottomSheet>
      )
      await rerender(sheet(false))
      await rerender(sheet(true))

      expect(focusedTexts()).toEqual(['August budget', 'August budget'])
    })
  })

  // The full-screen scrim comes before the sheet's own elements. Shown to TalkBack, it sometimes took
  // the focus when the sheet opened, and got it back after a dialog over the sheet closed (Pixel 9).
  it('hides the scrim from TalkBack, so its focus stays in the sheet', async () => {
    await renderSheet({ label: 'August budget' })

    const scrim = screen.getByTestId('sheet-scrim', { includeHiddenElements: true })
    expect(scrim.props.importantForAccessibility).toBe('no-hide-descendants')
    expect(scrim.props.accessible).toBe(false)
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
  })

  it('shows nothing when not visible', async () => {
    await renderSheet({ visible: false })

    expect(screen.queryByText('Body')).toBeNull()
  })

  it('closes on a scrim tap, on the Android back button and on a swipe down', async () => {
    const { onClose } = await renderSheet()

    await fireEvent.press(screen.getByTestId('sheet-scrim', { includeHiddenElements: true }))
    await pressBack()
    await swipeDown()

    expect(onClose).toHaveBeenCalledTimes(3)
  })

  it('listens for the back button only while it is open', async () => {
    const { onClose, rerender } = await renderSheet({ visible: false })
    expect(backListeners).toHaveLength(0)

    await rerender(
      <BottomSheet
        visible
        onClose={onClose}
      />
    )
    expect(backListeners).toHaveLength(1)

    await rerender(
      <BottomSheet
        visible={false}
        onClose={onClose}
      />
    )
    expect(backListeners).toHaveLength(0)
  })

  it('does not dismiss a sheet it never presented, so the sheet still opens later', async () => {
    // The library marks a sheet dismissed before it was ever presented as dismissing, and then
    // never shows it: on the device the sheet did not open.
    const dismiss = jest.spyOn(BottomSheetModal.prototype, 'dismiss')
    const { onClose, rerender } = await renderSheet({ visible: false })
    expect(dismiss).not.toHaveBeenCalled()

    await rerender(
      <BottomSheet
        visible
        onClose={onClose}
      >
        <Text>Body</Text>
      </BottomSheet>
    )
    expect(screen.getByText('Body')).toBeTruthy()

    await rerender(
      <BottomSheet
        visible={false}
        onClose={onClose}
      >
        <Text>Body</Text>
      </BottomSheet>
    )
    expect(dismiss).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Body')).toBeNull()
  })

  it('closes on a swipe down before it has slid all the way up, the first time and later', async () => {
    const present = jest.spyOn(BottomSheetModal.prototype, 'present')
    // The finger stops the slide: the library never says that the sheet is up.
    present.mockImplementation(function (this: MountedModal) {
      this.setState({ presented: true })
    })
    const { onClose, rerender } = await renderSheet()
    await swipeDown()
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(present).toHaveBeenCalledTimes(1)

    for (const visible of [false, true]) {
      await rerender(
        <BottomSheet
          visible={visible}
          onClose={onClose}
        />
      )
    }
    await swipeDown()
    expect(onClose).toHaveBeenCalledTimes(2)
    expect(present).toHaveBeenCalledTimes(2)
  })

  describe('wanted again while it slides away', () => {
    /** A sheet that is closed and wanted again at once. The library ends what it began, and says so with `end`. */
    async function closeAndReturn() {
      const slideAway = BottomSheetModal.prototype.dismiss
      const present = jest.spyOn(BottomSheetModal.prototype, 'present')
      const { onClose, rerender } = await renderSheet()
      const show = (visible: boolean) =>
        rerender(
          <BottomSheet
            testID='sheet'
            visible={visible}
            onClose={onClose}
          >
            <Text>Body</Text>
          </BottomSheet>
        )
      jest.spyOn(BottomSheetModal.prototype, 'dismiss').mockImplementationOnce(() => {})
      await show(false)
      present.mockImplementationOnce(() => {})
      await show(true)
      expect(present).toHaveBeenCalledTimes(2)
      const end = () => act(() => slideAway.call(sheetModal()))
      return { onClose, show, end, present }
    }

    it('comes back, and that is no close of the user', async () => {
      const { onClose, end, present } = await closeAndReturn()
      await end()

      expect(onClose).not.toHaveBeenCalled()
      expect(present).toHaveBeenCalledTimes(3)
      expect(screen.getByText('Body')).toBeTruthy()

      // It is up again, so a swipe down closes it.
      await swipeDown()
      expect(onClose).toHaveBeenCalledTimes(1)
      expect(present).toHaveBeenCalledTimes(3)
    })

    it('comes back too when the library says twice that it is gone', async () => {
      const { onClose, end, present } = await closeAndReturn()
      // As on a phone (5.2.14): from the sheet, and then from its portal, also after the sheet is back.
      const { onDismiss } = sheetModal().props
      await end()
      await act(() => onDismiss?.())

      expect(onClose).not.toHaveBeenCalled()
      expect(present).toHaveBeenCalledTimes(3)
      expect(screen.getByText('Body')).toBeTruthy()

      await swipeDown()
      expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('stays closed when it is not wanted any more at the end', async () => {
      const { onClose, show, end, present } = await closeAndReturn()
      jest.spyOn(BottomSheetModal.prototype, 'dismiss').mockImplementationOnce(() => {})
      await show(false)
      // Its scrim is still there, and closes nothing.
      await fireEvent.press(screen.getByTestId('sheet-scrim', { includeHiddenElements: true }))
      await end()

      expect(onClose).not.toHaveBeenCalled()
      expect(present).toHaveBeenCalledTimes(2)
      expect(screen.queryByText('Body')).toBeNull()
    })
  })

  it('does not call onClose when the caller closes it', async () => {
    const { onClose, rerender } = await renderSheet()

    await rerender(
      <BottomSheet
        testID='sheet'
        visible={false}
        onClose={onClose}
      >
        <Text>Body</Text>
      </BottomSheet>
    )

    expect(screen.queryByText('Body')).toBeNull()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('is a BottomSheetModal that sizes to its content, closes on a swipe and keeps above the keyboard', async () => {
    await renderSheet()

    expect(sheetModal().props).toMatchObject({
      enableDynamicSizing: true,
      enablePanDownToClose: true,
      keyboardBehavior: 'interactive',
      keyboardBlurBehavior: 'restore',
      // No "Bottom Sheet, adjustable" stop for TalkBack: it reads the sheet's own elements.
      accessible: false,
      accessibilityLabel: null,
      accessibilityRole: null,
    })
  })

  it('draws the panel in surface2 with radius.xl top corners, and the grabber as its handle', async () => {
    await renderSheet()

    expect(
      StyleSheet.flatten(screen.getByTestId('sheet-background', { includeHiddenElements: true }).props.style)
    ).toMatchObject({
      backgroundColor: colors.surface2,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
    })
    const handle = screen.getByTestId('sheet-handle', { includeHiddenElements: true })
    expect(StyleSheet.flatten(handle.props.style)).toMatchObject({ paddingTop: 10, paddingBottom: 16 })
    expect(handle.props.importantForAccessibility).toBe('no-hide-descendants')
  })

  it('pads its content 20 at the sides and 20 plus the bottom inset at the foot', async () => {
    await renderSheet()

    expect(StyleSheet.flatten(screen.getByTestId('sheet').props.style)).toMatchObject({
      paddingHorizontal: 20,
      // The bottom inset is 0 in Jest.
      paddingBottom: 20,
    })
  })

  it('drops the bottom inset from its foot while the keyboard is up, which covers the navigation bar', async () => {
    const runtime = (UnistylesRuntime as unknown as { miniRuntime: { insets: { bottom: number } } }).miniRuntime
    runtime.insets.bottom = 24
    const paddingBottom = () => StyleSheet.flatten(screen.getByTestId('sheet').props.style).paddingBottom

    try {
      await renderSheet()
      expect(paddingBottom()).toBe(44)

      await keyboard('keyboardWillShow')
      expect(paddingBottom()).toBe(20)

      await keyboard('keyboardWillHide')
      expect(paddingBottom()).toBe(44)
    } finally {
      runtime.insets.bottom = 0
    }
  })

  it('scrolls its content when scrollable', async () => {
    await renderSheet({ scrollable: true })

    // The library's Jest mock draws BottomSheetScrollView as React Native's ScrollView.
    expect(queryAllByHostType('RCTScrollView')).toHaveLength(1)
  })

  it('gives a TextField the sheet’s own input, so the sheet moves up with the keyboard', async () => {
    await renderSheet({}, <TextField label='Monthly budget' />)

    // The Jest mock of BottomSheetTextInput (jest-setup.js) marks its TextInput.
    expect(queryAllByHostType('TextInput').filter((node) => node.props.testOnly_bottomSheetTextInput)).toHaveLength(1)
  })

  // The library's portal passes the sheet's content on one commit late: the field keeps what is typed until then.
  it('keeps the keys typed in a TextField before its new value comes back', async () => {
    const onChangeText = jest.fn()
    await renderSheet(
      {},
      <TextField
        testID='field'
        value=''
        onChangeText={onChangeText}
      />
    )

    await fireEvent.changeText(screen.getByTestId('field'), 'P')
    await fireEvent.changeText(screen.getByTestId('field'), 'Pe')

    expect(screen.getByTestId('field').props.value).toBe('Pe')
    expect(onChangeText.mock.calls).toEqual([['P'], ['Pe']])
  })

  it('sets the label in the label token, textSubtle, and the title in headingSm', async () => {
    await renderSheet({ label: 'Add an expense', title: 'Move to a category' })

    expect(StyleSheet.flatten(screen.getByText('Add an expense').props.style)).toMatchObject({
      fontSize: typography.label.fontSize,
      color: colors.textSubtle,
    })
    expect(screen.getByText('Add an expense').parent).toHaveStyle({ marginBottom: 12 })
    expect(StyleSheet.flatten(screen.getByText('Move to a category').props.style)).toMatchObject({
      fontSize: typography.headingSm.fontSize,
    })
  })

  it('draws the action pair, and each button does its own thing', async () => {
    const onCancel = jest.fn()
    const onSave = jest.fn()
    const { onClose } = await renderSheet({
      actions: {
        secondary: { label: 'Cancel', onPress: onCancel },
        primary: { label: 'Save budget', onPress: onSave },
      },
    })

    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Save budget' }))

    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('draws a title with an icon as a line of text', async () => {
    await renderSheet({ title: 'Added', titleIcon: Check })

    expect(screen.getByRole('header', { name: 'Added' })).toHaveStyle({ fontSize: typography.title.fontSize })
    expect(getIcon(Check).props.stroke).toBe(colors.brandLink)
  })

  describe('with its actions pinned', () => {
    const pinned = (onSave: () => void, disabled = false): Partial<BottomSheetProps> => ({
      scrollable: true,
      pinActions: true,
      actions: { primary: { label: 'Add', onPress: onSave, disabled } },
    })

    it('draws them under what scrolls, on the colour of the sheet, and TalkBack reads them last', async () => {
      await renderSheet(pinned(jest.fn()))

      const [scroll] = queryAllByHostType('RCTScrollView')
      expect(scroll.queryAll((node) => node.props.testID === 'sheet-actions')).toHaveLength(0)
      expect(screen.getByTestId('sheet-actions')).toHaveStyle({ backgroundColor: colors.surface2 })
      expect(talkBackStops(screen.container).map(({ name }) => name)).toEqual(['Body', 'Add'])
    })

    it('keeps the same buttons mounted while they change what they do', async () => {
      const first = jest.fn()
      const second = jest.fn()
      const { rerender, onClose } = await renderSheet(pinned(first, true))
      const footer = sheetModal().props.footerComponent
      expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled()

      await rerender(
        <BottomSheet
          testID='sheet'
          visible
          onClose={onClose}
          {...pinned(second)}
        />
      )
      await fireEvent.press(screen.getByRole('button', { name: 'Add' }))

      expect(sheetModal().props.footerComponent).toBe(footer)
      expect(first).not.toHaveBeenCalled()
      expect(second).toHaveBeenCalledTimes(1)
    })
  })

  it('has no action pair unless given one', async () => {
    await renderSheet()

    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('renders the stories, and opens and closes them', async () => {
    await render(<Playground />)
    await fireEvent.press(screen.getByRole('button', { name: 'Open the sheet' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByText('Last closed: Cancel')).toBeTruthy()

    await render(<AddExpense />)
    await fireEvent.press(screen.getByRole('button', { name: 'Add an expense' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Scan SMS, 3 new bank alerts waiting' }))
    expect(screen.getByText('Last closed: an option')).toBeTruthy()

    await render(<WithKeyboard />)
    await fireEvent.press(screen.getByRole('button', { name: 'Edit the budget' }))
    expect(screen.getByText('Monthly budget')).toBeTruthy()

    await render(<WithTitle />)
    await fireEvent.press(screen.getByRole('button', { name: 'Recategorise' }))
    await pressBack()
    expect(screen.getByText('Last closed: swipe, scrim or Back')).toBeTruthy()

    await render(<Scrollable />)
    await fireEvent.press(screen.getByRole('button', { name: 'A long list' }))
    expect(screen.getByText('Category 24')).toBeTruthy()

    await render(<Forms />)
    expect(screen.getByRole('button', { name: 'Add an expense' })).toBeTruthy()
  })
})
