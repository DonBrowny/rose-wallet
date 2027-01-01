import { CREDIT, DERIVED, ROSE_APPROVED } from '@/gallery/sample-formats'
import { fetchMessageFormat, setMessageFormatStatus } from '@/services/database/message-formats-repository'
import { settle } from '@/test-utils/settle'
import { ToastHost } from '@/ui/molecules/toast/toast-host'
import { getPatternSamplesByName } from '@/utils/mmkv/pattern-samples'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { FormatDerivedScreen } from './format-derived-screen'

const mockRouter = { push: jest.fn(), back: jest.fn() }
const mockIsFocused = jest.fn()

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useNavigation: () => ({ isFocused: mockIsFocused }),
  useLocalSearchParams: () => ({ id: '2' }),
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}))
jest.mock('rose-sms-reader', () => ({}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/message-formats-repository')
jest.mock('@/utils/mmkv/pattern-samples')

const IGNORED = { ...CREDIT, id: 2, name: 'credit', latest: [] }

const REVIEWED_AT = { at: new Date(2026, 7, 1), decidedBy: 'user' as const }

let queryClient: QueryClient

beforeEach(() => {
  jest.clearAllMocks()
  mockIsFocused.mockReturnValue(true)
  jest.mocked(setMessageFormatStatus).mockResolvedValue(REVIEWED_AT)
  jest.mocked(fetchMessageFormat).mockResolvedValue(DERIVED)
  jest.mocked(getPatternSamplesByName).mockReturnValue([{}, {}, {}] as never)
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
})

afterEach(() => queryClient.clear())

async function renderScreen() {
  await render(
    <QueryClientProvider client={queryClient}>
      <FormatDerivedScreen />
      <ToastHost />
    </QueryClientProvider>
  )
  await settle()
}

async function press(name: string) {
  await fireEvent.press(screen.getByRole('button', { name }))
  await settle()
}

describe('FormatDerivedScreen', () => {
  it('shows the format of the link, with how many examples were tagged', async () => {
    await renderScreen()

    expect(fetchMessageFormat).toHaveBeenCalledWith(2)
    expect(getPatternSamplesByName).toHaveBeenCalledWith(DERIVED.name)
    expect(screen.getByText(/^Built from the three examples you tagged\./)).toBeTruthy()
  })

  it('opens the tagging screen for Redo, and Done goes back', async () => {
    await renderScreen()
    await press('Redo')
    await press('Done')

    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/(shared)/pattern-review', params: { patternId: 2 } })
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('stops using the format, goes back, and Undo puts it back in use', async () => {
    await renderScreen()
    await press('Stop using')

    expect(setMessageFormatStatus).toHaveBeenLastCalledWith(2, 'rejected', undefined)
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Format ignored')).toBeTruthy()

    await press('Undo')
    expect(setMessageFormatStatus).toHaveBeenLastCalledWith(2, 'approved', REVIEWED_AT)
  })

  it('brings an ignored format back to Needs review, and Undo ignores it again', async () => {
    jest.mocked(fetchMessageFormat).mockResolvedValue(IGNORED)
    await renderScreen()
    await press('Bring back')

    expect(setMessageFormatStatus).toHaveBeenLastCalledWith(2, 'needs-review', undefined)
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Format is back in Needs review')).toBeTruthy()

    await press('Undo')
    expect(setMessageFormatStatus).toHaveBeenLastCalledWith(2, 'rejected', REVIEWED_AT)
  })

  it('asks again about a format Rose approved by itself, and Undo makes it Rose’s again (#282)', async () => {
    const ROSES = { at: new Date(2026, 7, 2), decidedBy: 'rose' as const }
    jest.mocked(fetchMessageFormat).mockResolvedValue(ROSE_APPROVED)
    jest.mocked(setMessageFormatStatus).mockResolvedValue(ROSES)
    await renderScreen()
    expect(screen.queryByRole('button', { name: 'Stop using' })).toBeNull()
    await press('Ask me again')

    // As the user's decision: it never approves itself again.
    expect(setMessageFormatStatus).toHaveBeenLastCalledWith(2, 'needs-review', undefined)
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Format is back in Needs review')).toBeTruthy()

    await press('Undo')
    expect(setMessageFormatStatus).toHaveBeenLastCalledWith(2, 'approved', ROSES)
  })

  it('refreshes the lists, the messages to review and getting started after a change', async () => {
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries')
    await renderScreen()
    await press('Stop using')

    expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
      ['message-formats'],
      ['sms-transactions'],
      ['skipped-spends'],
      ['getting-started-patterns'],
    ])
  })

  it('does not go back again when the user left while the format was changing', async () => {
    jest.mocked(setMessageFormatStatus).mockImplementation(async () => {
      mockIsFocused.mockReturnValue(false)
      return REVIEWED_AT
    })
    await renderScreen()
    await press('Stop using')

    expect(mockRouter.back).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Format ignored')).toBeTruthy()
  })

  it('stays and says so when the change fails', async () => {
    jest.mocked(setMessageFormatStatus).mockRejectedValue(new Error('disk'))
    await renderScreen()
    await press('Stop using')

    expect(screen.getByLabelText('Couldn’t change this format')).toBeTruthy()
    expect(mockRouter.back).not.toHaveBeenCalled()
  })

  it.each([
    ['is gone', () => jest.mocked(fetchMessageFormat).mockResolvedValueOnce(null)],
    ['cannot be read', () => jest.mocked(fetchMessageFormat).mockRejectedValueOnce(new Error('disk'))],
  ])('offers to try again when the format %s', async (_, fail) => {
    fail()
    await renderScreen()
    expect(screen.getByText('Something went wrong')).toBeTruthy()

    await press('Try again')
    expect(screen.getByRole('header', { name: 'Card spend' })).toBeTruthy()
  })
})
