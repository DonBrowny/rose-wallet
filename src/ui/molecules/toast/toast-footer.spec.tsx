import { FooterActionBar } from '@/ui/molecules/footer-action-bar/footer-action-bar'
import { BottomSheet } from '@/ui/organisms/bottom-sheet/bottom-sheet'
import { ManualEntryView } from '@/ui/organisms/manual-entry-view/manual-entry-view'
import { OnboardingPage } from '@/ui/organisms/onboarding-page/onboarding-page'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { router, Stack, type Href } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import type { ReactElement } from 'react'
import { StyleSheet, Text } from 'react-native'
import { hideToast, showToast, ToastHost } from './toast-host'

// Where a toast sits: 16 above the footer of the screen or sheet the user sees (#184).

const noop = () => {}
const undo = { label: 'Undo', onPress: noop }

// Hidden elements too: in Jest a sheet is drawn beside the host, and its accessibilityViewIsModal hides what is beside it.
const get = (testID: string) => screen.getByTestId(testID, { includeHiddenElements: true })
const toastBottom = () => StyleSheet.flatten(get('toast-host').props.style).bottom

function layOut(testID: string, height: number) {
  return fireEvent(get(testID), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 360, height } },
  })
}

async function renderWithToast(ui: ReactElement) {
  await render(
    <>
      {ui}
      <ToastHost />
    </>
  )
  await act(async () => {
    showToast({ message: 'Expense deleted', action: undo })
  })
}

const Footer = ({ testID }: { testID: string }) => (
  <FooterActionBar
    testID={testID}
    primary={{ label: 'Save' }}
  />
)

afterEach(() => act(() => hideToast()))

describe('a toast and a footer', () => {
  it.each([
    ['FooterActionBar', 'footer', () => <Footer testID='footer' />],
    [
      'New expense',
      'entry-footer',
      () => (
        <ManualEntryView
          amount='5'
          onAmountKey={noop}
          onPressAmount={noop}
          now={new Date(2026, 7, 15)}
          categories={[]}
          categoryId={null}
          onSelectCategory={noop}
          name=''
          onChangeName={noop}
          receipts={{ receipts: [], onAdd: noop, onTakeOff: noop }}
          onBack={noop}
          onSave={noop}
        />
      ),
    ],
    [
      'onboarding',
      'page-footer',
      () => (
        <OnboardingPage
          testID='page'
          step={1}
          footer={<Text>Start</Text>}
        >
          {null}
        </OnboardingPage>
      ),
    ],
  ])('sits 16 above the footer of %s, and goes down when the footer goes', async (_, testID, footer) => {
    await renderWithToast(footer())
    await layOut(testID, 78)
    expect(toastBottom()).toBe(94)

    // A line above the buttons, or larger text, makes the footer taller.
    await layOut(testID, 110)
    expect(toastBottom()).toBe(126)

    await screen.rerender(<ToastHost />)
    expect(toastBottom()).toBe(16)
  })
})

it('is where the sizes in dp put it: a measured height is rounded to the pixels of the screen', async () => {
  await renderWithToast(<Footer testID='footer' />)

  // 100 dp at 420 dpi: 262.5 pixels, laid out as 262 or 263.
  for (const pixels of [262, 263]) {
    await layOut('footer', pixels / 2.625)
    expect(toastBottom()).toBe(116)
  }
})

describe('a toast that stays while the screen changes', () => {
  // The routes are only this spec's, not among the app's typed ones.
  const push = (path: string) => act(() => router.push(path as Href))

  async function openRoutes() {
    await renderRouter(
      {
        _layout: () => (
          <>
            <Stack />
            <ToastHost />
          </>
        ),
        index: () => <Text>list</Text>,
        plain: () => <Text>no footer</Text>,
        form: () => <Footer testID='form-footer' />,
        'group/_layout': () => <Stack />,
        'group/tall': () => <Footer testID='tall-footer' />,
      },
      { initialUrl: '/' }
    )
    await act(async () => {
      showToast({ message: 'Format ignored', action: undo })
    })
  }

  it('moves above the footer of each screen that opens, and back down where there is none', async () => {
    await openRoutes()
    expect(toastBottom()).toBe(16)

    await push('/form')
    await layOut('form-footer', 78)
    expect(toastBottom()).toBe(94)

    // The screens below stay mounted: their footers do not count.
    await push('/plain')
    expect(toastBottom()).toBe(16)

    await push('/group/tall')
    await layOut('tall-footer', 120)
    expect(toastBottom()).toBe(136)

    await act(() => router.back())
    expect(toastBottom()).toBe(16)
    await act(() => router.back())
    expect(toastBottom()).toBe(94)
    await act(() => router.back())
    expect(toastBottom()).toBe(16)
  })
})

describe('a toast over a sheet', () => {
  const Sheet = (props: { visible: boolean; hasActions?: boolean; scrollable?: boolean }) => (
    <>
      <Footer testID='footer' />
      <BottomSheet
        testID='sheet'
        onClose={noop}
        visible={props.visible}
        scrollable={props.scrollable}
        actions={props.hasActions ? { primary: { label: 'Move' } } : undefined}
      >
        <Text>Body</Text>
      </BottomSheet>
      <ToastHost />
    </>
  )

  async function openSheet(props: { hasActions?: boolean; scrollable?: boolean }) {
    await render(
      <Sheet
        visible
        {...props}
      />
    )
    await act(async () => {
      showToast({ message: 'Expense deleted', action: undo })
    })
    await layOut('footer', 78)
    await layOut('sheet', 400)
  }

  it('sits above the buttons of the sheet, and above the footer again once it closes', async () => {
    await openSheet({ hasActions: true, scrollable: true })
    await layOut('sheet-actions', 104)
    expect(toastBottom()).toBe(120)

    await screen.rerender(
      <Sheet
        visible={false}
        hasActions
        scrollable
      />
    )
    expect(toastBottom()).toBe(94)
  })

  it('sits above the whole of a sheet of options, with its handle', async () => {
    await openSheet({})

    expect(toastBottom()).toBe(400 + 30 + 16)
  })

  it('does not move for a sheet that scrolls and has no buttons: it can be moved clear of the toast', async () => {
    await openSheet({ scrollable: true })

    expect(toastBottom()).toBe(94)
  })
})
