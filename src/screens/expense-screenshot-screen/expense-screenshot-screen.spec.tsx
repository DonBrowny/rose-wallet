import { EXPENSE_SCREENSHOT_QUERY_KEY } from '@/hooks/use-expense-screenshot'
import { ExpenseDetailScreen } from '@/screens/expense-detail-screen/expense-detail-screen'
import { fetchExpenseDetail } from '@/services/database/transactions-repository'
import { fetchScreenshot, removeScreenshot } from '@/services/screenshots/screenshots'
import type { ExpenseDetail } from '@/types/expense'
import type { ReadScreenshot } from '@/types/screenshot'
import { ToastHost } from '@/ui/molecules/toast/toast-host'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router, Stack } from 'expo-router'
import { renderRouter, testRouter } from 'expo-router/testing-library'
import { BackHandler, Text } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { ExpenseScreenshotScreen } from './expense-screenshot-screen'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/transactions-repository')
jest.mock('@/services/database/categories-repository', () => ({ getAllCategories: async () => [] }))
jest.mock('@/services/screenshots/screenshots', () => ({
  fetchScreenshot: jest.fn(),
  removeScreenshot: jest.fn(),
}))

const EXPENSE = {
  id: 5,
  amount: 1375,
  merchantName: 'Meenakshi Sundaram',
  categoryName: 'Other',
  occurredAt: new Date(2026, 11, 14, 16, 5),
  source: 'screenshot',
  monthTotal: 2750,
} as ExpenseDetail

const SCREENSHOT: ReadScreenshot = {
  image: { uri: 'data:image/jpeg;base64,/9j/', width: 1080, height: 2400 },
  crop: { x: 0, y: 200, width: 1080, height: 600 },
  marks: {},
  reading: { merchant: 'Meenakshi Sundaram', amount: 1375, date: new Date(2026, 11, 14, 16, 5) },
}
const WHOLE = 'The whole screenshot: Meenakshi Sundaram, ₹1,375, 14 Dec 2026, 4:05 PM'

type BackListener = Parameters<typeof BackHandler.addEventListener>[1]
let backListeners: BackListener[]

/** Android asks the newest listener first, until one says that it has done something. */
const pressAndroidBack = () =>
  act(() => {
    const event = { type: 'hardwareBackPress', timeStamp: Date.now() }
    backListeners.toReversed().some((listener) => listener(event as never))
  })

/** renderRouter has Jest's own timers, on which TanStack Query tells of what has changed. */
const settle = () => act(() => jest.advanceTimersByTimeAsync(10))

const press = async (name: string) => {
  await fireEvent.press(screen.getByRole('button', { name }))
  await settle()
}

let queryClient: QueryClient
/** What is kept now: removing it empties this. */
let kept: ReadScreenshot | null

beforeEach(() => {
  backListeners = []
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, listener) => {
    backListeners.push(listener)
    return { remove: () => (backListeners = backListeners.filter((other) => other !== listener)) } as never
  })
  kept = SCREENSHOT
  jest.mocked(fetchExpenseDetail).mockResolvedValue(EXPENSE)
  jest.mocked(fetchScreenshot).mockImplementation(async () => kept)
  jest.mocked(removeScreenshot).mockImplementation(async () => {
    kept = null
  })
  queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: false } } })
})

afterEach(() => {
  queryClient.clear()
  jest.clearAllMocks()
})

function App() {
  return (
    <GestureHandlerRootView>
      <QueryClientProvider client={queryClient}>
        <Stack />
        <ToastHost />
      </QueryClientProvider>
    </GestureHandlerRootView>
  )
}

/** The screens under their real paths, with Home under them, as in src/app. */
async function open(path: string) {
  const app = await renderRouter(
    {
      _layout: { default: App, unstable_settings: { anchor: 'index' } },
      index: () => <Text>Home</Text>,
      '(shared)/_layout': () => <Stack screenOptions={{ headerShown: false }} />,
      '(shared)/settings/index': () => <Text>Settings</Text>,
      '(shared)/expense/[id]/index': ExpenseDetailScreen,
      '(shared)/expense/[id]/screenshot': ExpenseScreenshotScreen,
    },
    { initialUrl: path }
  )
  await act(async () => {})
  return app
}

/** As the user gets there: from the part of it on the expense. */
async function openFromExpense() {
  const app = await open('/')
  await testRouter.push('/expense/5')
  await fireEvent.press(await screen.findByRole('button', { name: /^Read from this screenshot: Meenakshi/ }))
  await screen.findByLabelText(WHOLE)
  return app
}

it('opens in full from the expense, with the same image', async () => {
  const app = await openFromExpense()

  expect(app.getPathname()).toBe('/expense/5/screenshot')
  expect(screen.getByRole('image', { name: WHOLE })).toBeOnTheScreen()
  expect(fetchScreenshot).toHaveBeenCalledWith(undefined, 5)
})

it.each([
  ['the Back on the screen', () => press('Back')],
  ['Android’s Back', pressAndroidBack],
])('goes back to the expense with %s, and from there Home', async (_name, goBack) => {
  const app = await openFromExpense()
  await goBack()
  expect(app.getPathname()).toBe('/expense/5')
  expect(screen.getByLabelText('₹1,375')).toBeOnTheScreen()

  await act(() => router.back())
  expect(app.getPathname()).toBe('/')
})

it.each([
  ['the Back on the screen', () => press('Back')],
  ['Android’s Back', pressAndroidBack],
])('goes to the expense with %s after a link opened it, and from there Home', async (_name, goBack) => {
  const app = await open('/expense/5/screenshot')
  await screen.findByLabelText(WHOLE)

  await goBack()
  expect(app.getPathname()).toBe('/expense/5')
  expect(await screen.findByLabelText('₹1,375')).toBeOnTheScreen()

  await act(() => router.back())
  expect(app.getPathname()).toBe('/')
})

it('asks first, and keeps the screenshot when the answer is Cancel', async () => {
  const app = await openFromExpense()
  await press('Remove screenshot')
  expect(screen.getByText(/^The ₹1,375 expense stays\./)).toBeOnTheScreen()

  await press('Cancel')
  expect(removeScreenshot).not.toHaveBeenCalled()
  expect(screen.queryByText('Remove the screenshot?')).toBeNull()
  expect(app.getPathname()).toBe('/expense/5/screenshot')
})

it('removes it, and the expense is there with its amount and without the card', async () => {
  const app = await openFromExpense()
  await press('Remove screenshot')
  await press('Remove')

  expect(removeScreenshot).toHaveBeenCalledTimes(1)
  expect(removeScreenshot).toHaveBeenCalledWith(undefined, 5)
  await waitFor(() => expect(app.getPathname()).toBe('/expense/5'))
  expect(screen.getByLabelText('₹1,375')).toBeOnTheScreen()
  expect(screen.getByLabelText('Source, Read from screenshot')).toBeOnTheScreen()
  expect(screen.queryByTestId('expense-detail-screenshot')).toBeNull()
})

it('removes it once when Remove is tapped twice', async () => {
  let finish = () => {}
  jest.mocked(removeScreenshot).mockImplementation(() => new Promise((resolve) => (finish = resolve)))
  await openFromExpense()
  await press('Remove screenshot')
  await press('Remove')
  await press('Remove')

  expect(removeScreenshot).toHaveBeenCalledTimes(1)
  await act(async () => finish())
})

it('says so when it can’t be removed, and still shows it', async () => {
  jest.mocked(removeScreenshot).mockRejectedValue(new Error('disk'))
  const app = await openFromExpense()
  await press('Remove screenshot')
  await press('Remove')

  expect(screen.getByLabelText('Couldn’t remove the screenshot')).toBeOnTheScreen()
  expect(screen.queryByText('Remove the screenshot?')).toBeNull()
  expect(screen.getByLabelText(WHOLE)).toBeOnTheScreen()
  expect(app.getPathname()).toBe('/expense/5/screenshot')
})

it('goes to the expense from a link when it has no screenshot, or its file is gone', async () => {
  kept = null
  const app = await open('/expense/5/screenshot')

  await waitFor(() => expect(app.getPathname()).toBe('/expense/5'))
  expect(await screen.findByLabelText('₹1,375')).toBeOnTheScreen()
  expect(screen.queryByTestId('expense-detail-screenshot')).toBeNull()
})

it('goes to the expense when the screenshot can’t be fetched', async () => {
  jest.mocked(fetchScreenshot).mockRejectedValue(new Error('disk'))
  const app = await open('/expense/5/screenshot')

  await waitFor(() => expect(app.getPathname()).toBe('/expense/5'))
})

it('goes Home when the expense is deleted, and shows none of its screenshot', async () => {
  jest.mocked(fetchExpenseDetail).mockResolvedValue(null)
  const app = await open('/expense/5/screenshot')

  await waitFor(() => expect(app.getPathname()).toBe('/'))
  expect(screen.queryByLabelText(WHOLE)).toBeNull()
})

it('shows it from a link after the expense was deleted and brought back', async () => {
  const app = await open('/')
  // What the delete left behind: the expense as gone, to be read again by the next screen that asks.
  queryClient.setQueryData(['expense-detail', 5], null)
  await queryClient.invalidateQueries({ queryKey: ['expense-detail'] })

  await act(() => router.push('/expense/5/screenshot'))
  expect(await screen.findByLabelText(WHOLE)).toBeOnTheScreen()
  expect(app.getPathname()).toBe('/expense/5/screenshot')
})

it.each(['/expense/abc', '/expense/abc/screenshot'])('goes Home from %s, whose id is no number', async (path) => {
  const app = await open(path)

  await waitFor(() => expect(app.getPathname()).toBe('/'))
  expect(fetchExpenseDetail).not.toHaveBeenCalled()
})

it('leaves the screen over it alone when the screenshot goes meanwhile', async () => {
  const app = await openFromExpense()
  await act(() => router.push('/(shared)/settings'))
  kept = null
  await act(() => queryClient.invalidateQueries({ queryKey: [EXPENSE_SCREENSHOT_QUERY_KEY] }))
  expect(app.getSegments()).toEqual(['(shared)', 'settings'])

  await act(() => router.back())
  await waitFor(() => expect(app.getPathname()).toBe('/expense/5'))
})

it('has the image in memory only while a screen shows it', async () => {
  await openFromExpense()
  const inMemory = () => queryClient.getQueryCache().find({ queryKey: [EXPENSE_SCREENSHOT_QUERY_KEY, 5] })
  await press('Back')
  expect(inMemory()?.state.data).toEqual(SCREENSHOT)

  await act(() => router.back())
  await waitFor(() => expect(inMemory()).toBeUndefined())
})
