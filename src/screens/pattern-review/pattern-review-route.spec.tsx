import PatternReviewRoute from '@/app/(shared)/pattern-review'
import { DERIVED } from '@/gallery/sample-formats'
import { fetchMessageFormat, setMessageFormatStatus } from '@/services/database/message-formats-repository'
import { getReviewSamples } from '@/services/sms-parsing/review-samples'
import { settle } from '@/test-utils/settle'
import { ToastHost } from '@/ui/molecules/toast/toast-host'
import { setPatternSamplesByName } from '@/utils/mmkv/pattern-samples'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react-native'

const mockRouter = { push: jest.fn(), back: jest.fn() }

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useNavigation: () => ({ isFocused: () => true }),
  useLocalSearchParams: () => ({ patternId: '2' }),
}))
jest.mock('rose-sms-reader', () => ({}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/message-formats-repository')
jest.mock('@/services/sms-parsing/review-samples')
jest.mock('@/utils/mmkv/pattern-samples')

const queryClient = new QueryClient()

beforeEach(() => {
  jest.clearAllMocks()
  jest
    .mocked(getReviewSamples)
    .mockResolvedValue([
      { smsId: 1, amount: 480, type: 'debit', merchantRaw: 'BLUE TOKAI', date: 1, sender: 'a', body: 'Rs 480 spent' },
    ])
})

async function renderRoute(status: 'needs-review' | 'approved') {
  jest.mocked(fetchMessageFormat).mockResolvedValue({ ...DERIVED, status })
  await render(
    <QueryClientProvider client={queryClient}>
      <PatternReviewRoute />
      <ToastHost />
    </QueryClientProvider>
  )
  await settle()
}

describe('the tagging route', () => {
  it('ignores a new format with "Not an expense", goes back, and Undo returns it to Needs review', async () => {
    await renderRoute('needs-review')
    await fireEvent.press(screen.getByText('Not an expense'))
    await settle()

    expect(setMessageFormatStatus).toHaveBeenLastCalledWith(2, 'rejected')
    expect(mockRouter.back).toHaveBeenCalledTimes(1)

    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }))
    await settle()
    expect(setMessageFormatStatus).toHaveBeenLastCalledWith(2, 'needs-review')
  })

  it('shows the messages of a format in use for Redo, without "Not an expense"', async () => {
    await renderRoute('approved')

    expect(screen.getByDisplayValue('BLUE TOKAI')).toBeTruthy()
    expect(screen.queryByText('Not an expense')).toBeNull()
  })

  it('stays, keeps the format and says so when it cannot learn from the tags', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    await renderRoute('approved')
    await fireEvent.changeText(screen.getByDisplayValue('480'), '9999')
    await fireEvent.press(screen.getByText('Approve'))
    await settle()

    expect(screen.getByLabelText(/^Rose can’t read the messages this way/)).toBeTruthy()
    expect(mockRouter.back).not.toHaveBeenCalled()
    expect(setPatternSamplesByName).not.toHaveBeenCalled()
  })

  it('says when the format is gone', async () => {
    jest.mocked(fetchMessageFormat).mockResolvedValue(null)
    await render(
      <QueryClientProvider client={queryClient}>
        <PatternReviewRoute />
      </QueryClientProvider>
    )
    await settle()

    expect(screen.getByText(/No message format found/)).toBeTruthy()
  })
})
