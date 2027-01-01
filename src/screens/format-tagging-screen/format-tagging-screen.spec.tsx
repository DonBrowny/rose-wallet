import PatternReviewRoute from '@/app/(shared)/pattern-review'
import { TO_TAG } from '@/gallery/sample-formats'
import { fetchMessageFormat, setMessageFormatStatus } from '@/services/database/message-formats-repository'
import { incrementPatternUsageByName, updatePatternTemplateByName } from '@/services/database/patterns-repository'
import { getUnmatchedSms } from '@/services/database/sms-messages-repository'
import { getReviewSamples } from '@/services/sms-parsing/review-samples'
import { settle } from '@/test-utils/settle'
import type { ReviewTxn } from '@/types/sms-parsing'
import { ToastHost } from '@/ui/molecules/toast/toast-host'
import { setPatternSamplesByName } from '@/utils/mmkv/pattern-samples'
import { buildTemplateFromLabels } from '@/utils/pattern/build-template-from-labels'
import { extractWithTemplate } from '@/utils/pattern/extract-with-template'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { BackHandler } from 'react-native'

const mockRouter = { push: jest.fn(), back: jest.fn() }

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useNavigation: () => ({ isFocused: () => true }),
  useLocalSearchParams: () => ({ patternId: '1' }),
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}))
jest.mock('rose-sms-reader', () => ({}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/message-formats-repository')
jest.mock('@/services/database/patterns-repository')
jest.mock('@/services/database/sms-messages-repository')
jest.mock('@/services/sms-parsing/review-samples')
jest.mock('@/utils/mmkv/pattern-samples')

/** The messages of TO_TAG as the app read them: the first with nothing, so it has to be tapped. */
const SAMPLES: ReviewTxn[] = TO_TAG.latest.map(({ id, sender, body, date, amount, merchant }, index) => ({
  smsId: id,
  sender,
  body,
  date: date.getTime(),
  type: 'debit',
  amount: index === 0 ? 0 : amount!,
  merchantRaw: index === 0 ? '' : merchant!,
}))
const NEXT_MESSAGE =
  'HDFC Bank: Rs.2,050.00 debited from a/c XX4412 on 21-08-26 to THIRD WAVE COFFEE. Ref 55219999. Not you? Call 18002586161'

let backListeners: Parameters<typeof BackHandler.addEventListener>[1][] = []

beforeEach(() => {
  jest.clearAllMocks()
  backListeners = []
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, listener) => {
    backListeners.push(listener)
    return { remove: () => (backListeners = backListeners.filter((other) => other !== listener)) }
  })
  jest.mocked(getReviewSamples).mockResolvedValue(SAMPLES)
  jest.mocked(getUnmatchedSms).mockResolvedValue([])
})

async function pressBack(): Promise<boolean> {
  let handled = false
  await act(() => {
    handled = [...backListeners].reverse().some((listener) => listener({ type: 'hardwareBackPress', timeStamp: 0 }))
  })
  return handled
}

async function renderRoute(status: 'needs-review' | 'approved' = 'needs-review') {
  jest.mocked(fetchMessageFormat).mockResolvedValue({ ...TO_TAG, status })
  await render(
    <QueryClientProvider client={new QueryClient()}>
      <PatternReviewRoute />
      <ToastHost />
    </QueryClientProvider>
  )
  await settle()
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

async function tagThreeExamples() {
  await press('Rs.480.00')
  await press('BLUE')
  await press('TOKAI.')
  await press('Next example')
  await press('Next example')
}

describe('the tagging screen', () => {
  it('approves the format from three tagged examples, and reads the next message of that kind', async () => {
    await renderRoute()
    await tagThreeExamples()
    await press('Approve')
    await settle()

    const template = jest.mocked(updatePatternTemplateByName).mock.calls[0]
    expect(template[0]).toBe(TO_TAG.name)
    expect(extractWithTemplate(template[1], NEXT_MESSAGE)).toEqual({ amount: 2050, merchantRaw: 'THIRD WAVE COFFEE' })
    expect(
      jest.mocked(setPatternSamplesByName).mock.calls[0][1].map(({ amount, merchantRaw }) => [amount, merchantRaw])
    ).toEqual([
      [480, 'BLUE TOKAI'],
      [1299, 'AMAZON PAY INDIA'],
      [75.5, 'CHAAYOS'],
    ])
    expect(incrementPatternUsageByName).toHaveBeenCalledWith(TO_TAG.name, 0)
    expect(screen.getByText('Format in use')).toBeTruthy()
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('saves the template typing the same values would build', async () => {
    await renderRoute()
    await tagThreeExamples()
    await press('Approve')
    await settle()

    const typed = buildTemplateFromLabels(
      SAMPLES.map(({ body }, index) => ({
        body,
        amount: [480, 1299, 75.5][index],
        merchant: ['BLUE TOKAI', 'AMAZON PAY INDIA', 'CHAAYOS'][index],
      }))
    )
    expect(jest.mocked(updatePatternTemplateByName).mock.calls[0][1]).toBe(typed?.template)
  })

  it('stays when approval fails, says so, and keeps the taps', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.mocked(updatePatternTemplateByName).mockRejectedValueOnce(new Error('disk full'))
    await renderRoute()
    await tagThreeExamples()
    await press('Approve')
    await settle()

    expect(screen.getByText('Rose couldn’t learn this format')).toBeTruthy()
    expect(mockRouter.back).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled()

    await press('Previous example')
    expect(screen.queryByText('Rose couldn’t learn this format')).toBeNull()
    await press('Previous example')
    expect(screen.getByTestId('tagging-row-merchant-value')).toHaveTextContent('BLUE TOKAI')

    await press('Next example')
    await press('Next example')
    await press('Approve')
    await settle()
    expect(updatePatternTemplateByName).toHaveBeenCalledTimes(2)
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('takes the approval error away when a tap changes the example', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.mocked(updatePatternTemplateByName).mockRejectedValueOnce(new Error('disk full'))
    await renderRoute()
    await tagThreeExamples()
    await press('Approve')
    await settle()
    expect(screen.getByText('Rose couldn’t learn this format')).toBeTruthy()

    await press('Amount, ₹75.50')
    expect(screen.queryByText('Rose couldn’t learn this format')).toBeNull()
  })

  it('offers to try again when the format cannot be read', async () => {
    jest.mocked(fetchMessageFormat).mockRejectedValueOnce(new Error('disk')).mockResolvedValue(TO_TAG)
    await render(
      <QueryClientProvider client={new QueryClient()}>
        <PatternReviewRoute />
      </QueryClientProvider>
    )
    await settle()

    await press('Try again')
    await settle()
    expect(screen.getByText('Example 1 of 3')).toBeTruthy()
  })

  it('goes to the example before with Android Back, and leaves from the first', async () => {
    await renderRoute()
    await tagThreeExamples()
    expect(screen.getByText('Example 3 of 3')).toBeTruthy()

    expect(await pressBack()).toBe(true)
    expect(screen.getByText('Example 2 of 3')).toBeTruthy()
    expect(await pressBack()).toBe(true)
    expect(screen.getByTestId('tagging-row-merchant-value')).toHaveTextContent('BLUE TOKAI')
    expect(await pressBack()).toBe(false)

    await press('Back')
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('ignores a new format with "Not an expense", goes back, and Undo returns it to Needs review', async () => {
    const REVIEWED_AT = new Date(2026, 7, 1)
    jest.mocked(setMessageFormatStatus).mockResolvedValue(REVIEWED_AT)
    await renderRoute()
    await press('Not an expense')
    await settle()

    expect(setMessageFormatStatus).toHaveBeenLastCalledWith(1, 'rejected', undefined)
    expect(mockRouter.back).toHaveBeenCalledTimes(1)

    await press('Undo')
    await settle()
    expect(setMessageFormatStatus).toHaveBeenLastCalledWith(1, 'needs-review', REVIEWED_AT)
  })

  it('tags a format in use again, without "Not an expense"', async () => {
    await renderRoute('approved')

    expect(screen.queryByText('Not an expense')).toBeNull()
    await tagThreeExamples()
    await press('Approve')
    await settle()
    expect(screen.getByText('Format updated')).toBeTruthy()
  })

  describe('a merchant the bank writes with two spaces', () => {
    const spaced = (amount: string, name: string, ref: string) =>
      `HDFC Bank: Rs.${amount} debited from a/c XX4412 on 18-08-26 to ${name}. Ref ${ref}. Not you? Call 18002586161`
    const read = (index: number, amount: number, name: string): ReviewTxn => ({
      ...SAMPLES[index],
      body: spaced(amount.toFixed(2), name, `5521093${index}`),
      amount,
      merchantRaw: name.replace(/\s+/g, ' '),
    })

    it('opens an example with its merchant tagged, and Approve puts the format in use', async () => {
      jest
        .mocked(getReviewSamples)
        .mockResolvedValue([read(0, 480, 'DEMO  CAFE'), read(1, 120, 'DEMO  VENDOR  INC'), read(2, 90, 'CHAAYOS')])
      await renderRoute()

      expect(screen.getByTestId('tagging-row-merchant-value')).toHaveTextContent('DEMO CAFE')
      await press('Next example')
      expect(screen.getByTestId('tagging-row-merchant-value')).toHaveTextContent('DEMO VENDOR INC')
      await press('Next example')
      await press('Approve')
      await settle()

      const template = jest.mocked(updatePatternTemplateByName).mock.calls[0][1]
      expect(extractWithTemplate(template, spaced('2,050.00', 'DEMO  BAKERY', '55219999'))).toEqual({
        amount: 2050,
        merchantRaw: 'DEMO BAKERY',
      })
      expect(screen.getByText('Format in use')).toBeTruthy()
      expect(mockRouter.back).toHaveBeenCalledTimes(1)
    })

    it('approves its only example with the merchant tapped word by word', async () => {
      jest.mocked(getReviewSamples).mockResolvedValue([{ ...read(0, 480, 'DEMO  CAFE'), amount: 0, merchantRaw: '' }])
      await renderRoute()

      await press('Rs.480.00')
      await press('DEMO')
      await press('CAFE.')
      await press('Approve')
      await settle()

      expect(screen.queryByText('Rose couldn’t learn this format')).toBeNull()
      expect(screen.getByText('Format in use')).toBeTruthy()
    })
  })

  it('says when the format is gone, and goes back', async () => {
    jest.mocked(fetchMessageFormat).mockResolvedValue(null)
    await render(
      <QueryClientProvider client={new QueryClient()}>
        <PatternReviewRoute />
      </QueryClientProvider>
    )
    await settle()

    expect(screen.getByText('This format is gone')).toBeTruthy()
    expect(screen.queryByText('Try again')).toBeNull()
    await press('Back')
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })
})
