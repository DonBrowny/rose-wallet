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
    const REVIEWED_AT = { at: new Date(2026, 7, 1), decidedBy: 'user' as const }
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

  describe('when Rose would read a tagged example wrong (#278)', () => {
    const withBalance = (amount: string, name: string, balance: string, ref: string) =>
      `HDFC Bank: Rs.${amount} debited from a/c XX4412 on 18-08-26 to ${name}. Avl Bal Rs.${balance}. Ref ${ref}`
    const sample = (index: number, body: string, amount: number, merchantRaw: string): ReviewTxn => ({
      ...SAMPLES[index],
      body,
      amount,
      merchantRaw,
    })
    const warned = () => JSON.stringify(jest.mocked(console.warn).mock.calls)

    beforeEach(() => {
      jest.spyOn(console, 'warn').mockImplementation(() => {})
    })

    it('names the example with another merchant, opens it with its taps, and approves once it is corrected', async () => {
      await renderRoute()
      await press('Rs.480.00')
      await press('BLUE')
      await press('Next example')
      await press('Next example')
      await press('Approve')
      await settle()

      expect(screen.getByText('Rose would read example 1 wrong')).toBeTruthy()
      expect(
        screen.getByText('You tagged “BLUE”. Rose would read “BLUE TOKAI”. Check the tags, then approve again.')
      ).toBeTruthy()
      expect(screen.getByText('Example 1 of 3')).toBeTruthy()
      expect(screen.getByTestId('tagging-row-merchant-value')).toHaveTextContent('BLUE')
      expect(screen.getByTestId('tagging-row-amount-value')).toHaveTextContent('₹480.00')
      expect(updatePatternTemplateByName).not.toHaveBeenCalled()
      expect(setPatternSamplesByName).not.toHaveBeenCalled()
      expect(mockRouter.back).not.toHaveBeenCalled()

      // The logged error names the kind and the example, and no value.
      expect(console.warn).toHaveBeenCalledWith('Approving the format failed', {
        kind: 'wrong',
        field: 'merchant',
        example: 1,
      })
      for (const value of ['BLUE', 'TOKAI', '480', 'HDFC', 'AMAZON']) expect(warned()).not.toContain(value)

      await press('Merchant, BLUE')
      await press('TOKAI.')
      expect(screen.queryByTestId('tagging-approve-error')).toBeNull()
      expect(screen.getByTestId('tagging-row-merchant-value')).toHaveTextContent('BLUE TOKAI')
      await press('Next example')
      await press('Next example')
      await press('Approve')
      await settle()

      expect(updatePatternTemplateByName).toHaveBeenCalledTimes(1)
      expect(screen.getByText('Format in use')).toBeTruthy()
      expect(mockRouter.back).toHaveBeenCalledTimes(1)
    })

    it('names the example with another amount, and approves once it is corrected', async () => {
      jest
        .mocked(getReviewSamples)
        .mockResolvedValue([
          sample(0, withBalance('480.00', 'BLUE TOKAI', '52,000.00', '55210934'), 480, 'BLUE TOKAI'),
          sample(1, withBalance('1,299.00', 'AMAZON PAY INDIA', '50,701.00', '55210990'), 50701, 'AMAZON PAY INDIA'),
          sample(2, withBalance('75.50', 'CHAAYOS', '50,625.50', '55211002'), 75.5, 'CHAAYOS'),
        ])
      await renderRoute()
      await press('Next example')
      await press('Next example')
      await press('Approve')
      await settle()

      expect(screen.getByText('Rose would read example 2 wrong')).toBeTruthy()
      expect(
        screen.getByText('You tagged ₹50,701.00. Rose would read ₹1,299.00. Check the tags, then approve again.')
      ).toBeTruthy()
      expect(screen.getByText('Example 2 of 3')).toBeTruthy()
      expect(console.warn).toHaveBeenCalledWith('Approving the format failed', {
        kind: 'wrong',
        field: 'amount',
        example: 2,
      })
      for (const value of ['50701', '50,701', '1299', '1,299', 'AMAZON']) expect(warned()).not.toContain(value)

      await press('Amount, ₹50,701.00')
      await press('Rs.1,299.00')
      expect(screen.queryByTestId('tagging-approve-error')).toBeNull()
      await press('Next example')
      await press('Approve')
      await settle()

      expect(updatePatternTemplateByName).toHaveBeenCalledTimes(1)
      expect(screen.getByText('Format in use')).toBeTruthy()
    })

    it('names the examples it can’t read, and keeps the taps', async () => {
      jest
        .mocked(getReviewSamples)
        .mockResolvedValue([
          SAMPLES[1],
          sample(1, 'Dear customer, INR 310 was paid to TEA STALL from your wallet. Thank you', 310, 'TEA STALL'),
          sample(2, 'Your UPI payment of Rs 95 towards BOOK NOOK is successful', 95, 'BOOK NOOK'),
        ])
      await renderRoute()
      await press('Next example')
      await press('Next example')
      await press('Approve')
      await settle()

      expect(screen.getByText('Rose can’t read examples 2 and 3')).toBeTruthy()
      expect(
        screen.getByText(
          'They are worded differently from the others. Check the tags. If they are right, go back: these messages stay in the review.'
        )
      ).toBeTruthy()
      expect(screen.getByText('Example 2 of 3')).toBeTruthy()
      expect(screen.getByTestId('tagging-row-merchant-value')).toHaveTextContent('TEA STALL')
      expect(console.warn).toHaveBeenCalledWith('Approving the format failed', { kind: 'unread', examples: [2, 3] })
      expect(updatePatternTemplateByName).not.toHaveBeenCalled()

      await press('Next example')
      expect(screen.queryByTestId('tagging-approve-error')).toBeNull()
    })

    it('approves with an example it doesn’t read, and says Rose still asks about messages like it', async () => {
      jest
        .mocked(getReviewSamples)
        .mockResolvedValue([
          SAMPLES[1],
          SAMPLES[2],
          sample(2, 'Dear customer, INR 310 was paid to TEA STALL from your wallet. Thank you', 310, 'TEA STALL'),
        ])
      await renderRoute()
      await press('Next example')
      await press('Next example')
      await press('Approve')
      await settle()

      expect(screen.getByText('Format in use. Rose still asks about messages like example 3.')).toBeTruthy()
      expect(mockRouter.back).toHaveBeenCalledTimes(1)
    })
  })
})
