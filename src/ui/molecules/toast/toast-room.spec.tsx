import * as categories from '@/ui/organisms/categories-manage-view/categories-manage-view.stories'
import * as detail from '@/ui/organisms/expense-detail-view/expense-detail-view.stories'
import * as history from '@/ui/organisms/history-view/history-view.stories'
import * as importing from '@/ui/organisms/import-statement-view/import-statement-view.stories'
import * as formats from '@/ui/organisms/message-formats-view/message-formats-view.stories'
import * as imports from '@/ui/organisms/past-imports-view/past-imports-view.stories'
import * as settings from '@/ui/organisms/settings-view/settings-view.stories'
import * as review from '@/ui/organisms/sms-review-view/sms-review-view.stories'
import * as templates from '@/ui/organisms/statement-templates-view/statement-templates-view.stories'
import { composeStories } from '@storybook/react'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ComponentType } from 'react'
import { StyleSheet } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { hideToast, showToast, ToastHost } from './toast-host'

// Screens whose scrolling content ends in something to tap: with a toast up, it can be scrolled clear of it (#184).
const { FromSms } = composeStories(detail)
const { Cards, List } = composeStories(review)
const { Start, Failed } = composeStories(importing)
const { Imports } = composeStories(imports)
const { Templates } = composeStories(templates)
const { SmsOn } = composeStories(settings)
const { Full } = composeStories(categories)
const { All } = composeStories(formats)
const { SixMonths, Empty } = composeStories(history)

const room = () => {
  const view = screen.queryByTestId('toast-room', { includeHiddenElements: true })
  return view ? StyleSheet.flatten(view.props.style).height : 0
}

async function showMeasured(height: number) {
  await act(async () => {
    showToast({ message: 'Expense deleted', action: { label: 'Undo', onPress: () => {} } })
  })
  await fireEvent(screen.getByTestId('toast-holder'), 'layout', { nativeEvent: { layout: { height } } })
}

afterEach(() => act(() => hideToast()))

describe('the room for a toast at the end of a screen', () => {
  it.each<[string, ComponentType]>([
    ['Expense detail', FromSms],
    ['SMS review, cards', Cards],
    ['SMS review, list', List],
    ['Import, its first step', Start],
    ['Past imports', Imports],
    ['Statement templates', Templates],
    ['Settings', SmsOn],
    ['Manage categories', Full],
    ['Message formats', All],
    ['History', SixMonths],
    ['History, empty', Empty],
  ])('is as high as the toast and the 16 under it: %s', async (_, Screen) => {
    await render(
      <GestureHandlerRootView>
        <Screen />
        <ToastHost />
      </GestureHandlerRootView>
    )
    await act(async () => {})
    expect(room()).toBe(0)

    await showMeasured(46)
    expect(room()).toBe(62)

    // Taking it away would move what the user has scrolled to. A taller toast adds to it, a lower one does not.
    await act(() => hideToast())
    expect(room()).toBe(62)
    await showMeasured(64)
    expect(room()).toBe(80)
    await showMeasured(46)
    expect(room()).toBe(80)
  })

  it('is not needed above a footer: the toast is over it, and its height is no part of the content', async () => {
    await render(
      <>
        <Failed />
        <ToastHost />
      </>
    )

    await showMeasured(46)

    expect(screen.getByTestId('import-another')).toBeTruthy()
    expect(room()).toBe(0)
  })
})
