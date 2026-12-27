import { CARD, CREDIT, DEBIT } from '@/gallery/sample-formats'
import { endTour, showTip, useTourStore } from '@/hooks/use-tour-store'
import { fetchMessageFormats } from '@/services/database/message-formats-repository'
import { allowSmsAccess } from '@/services/sms-parsing/allow-sms-access'
import { PatternDiscoveryService } from '@/services/sms-parsing/pattern-discovery-service'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import type { MessageFormat } from '@/types/message-format'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { answerMeasure } from '@/test-utils/answer-measure'
import { settle } from '@/test-utils/settle'
import { hideToast, ToastHost } from '@/ui/molecules/toast/toast-host'
import { storage } from '@/utils/mmkv/storage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { BackHandler } from 'react-native'
import { MessageFormatsScreen } from './message-formats-screen'

const mockRouter = { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() }

let mockIsFocused = true

jest.mock('expo-router', () => ({
  useIsFocused: () => mockIsFocused,
  useRouter: () => mockRouter,
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}))
jest.mock('rose-sms-reader', () => ({}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/message-formats-repository')
jest.mock('@/services/sms-parsing/allow-sms-access')
jest.mock('@/services/sms-parsing/sms-permission-service', () => ({
  SMSPermissionService: { checkPermission: jest.fn() },
}))
jest.mock('@/services/sms-parsing/pattern-discovery-service', () => ({ PatternDiscoveryService: { scan: jest.fn() } }))

const scan = jest.mocked(PatternDiscoveryService.scan)
const LAST_SCAN = new Date(2025, 7, 18, 6, 2).getTime()

let queryClient: QueryClient
/** What the database holds, and what a scan adds to it. */
let stored: MessageFormat[]
let found: MessageFormat[]

function setAccess(granted: boolean) {
  jest.mocked(SMSPermissionService.checkPermission).mockResolvedValue({ granted, canAskAgain: true, message: '' })
}

beforeEach(() => {
  jest.clearAllMocks()
  // The toast of the test before.
  hideToast()
  mockIsFocused = true
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  storage.clearAll()
  storage.set(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT, LAST_SCAN)
  setAccess(true)
  stored = [DEBIT, CARD, CREDIT]
  found = []
  jest.mocked(fetchMessageFormats).mockImplementation(async () => stored)
  scan.mockImplementation(async () => {
    stored = [...stored, ...found]
    storage.set(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT, Date.now())
    return { formatsFound: found.length }
  })
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
})

afterEach(() => {
  queryClient.clear()
  jest.restoreAllMocks()
})

async function renderScreen() {
  await render(
    <QueryClientProvider client={queryClient}>
      <MessageFormatsScreen />
      <ToastHost />
    </QueryClientProvider>
  )
  await settle()
}

async function press(name: string | RegExp) {
  await fireEvent.press(screen.getByRole('button', { name }))
  await settle()
}

const cards = () => screen.queryAllByTestId(/^formats-card-\d+$/)

describe('MessageFormatsScreen', () => {
  it('shows the formats and the time of the last scan, without scanning', async () => {
    await renderScreen()

    expect(cards()).toHaveLength(3)
    expect(screen.getByText('Last scanned 18 Aug 2025, 6:02 AM')).toBeTruthy()
    expect(scan).not.toHaveBeenCalled()
  })

  it('filters the list', async () => {
    await renderScreen()
    await press('Ignored 1')

    expect(cards()).toHaveLength(1)
  })

  it('opens a format to review in the tagging screen, and the others in the derived view', async () => {
    await renderScreen()
    await press(/^Money sent, Needs review/)
    await press(/^Card spend, In use/)
    await press(/^Money received, Ignored/)

    expect(mockRouter.push.mock.calls).toEqual([
      [{ pathname: '/(shared)/pattern-review', params: { patternId: DEBIT.id } }],
      [{ pathname: '/(shared)/message-format/[id]', params: { id: CARD.id } }],
      [{ pathname: '/(shared)/message-format/[id]', params: { id: CREDIT.id } }],
    ])
  })

  it('shows what a rescan found', async () => {
    found = [{ ...DEBIT, id: 9 }]
    await renderScreen()
    await press('Rescan messages')

    expect(scan).toHaveBeenCalledTimes(1)
    expect(cards()).toHaveLength(4)
    expect(screen.getByRole('button', { name: 'Needs review 2' })).toBeTruthy()
    expect(screen.queryByText('Last scanned 18 Aug 2025, 6:02 AM')).toBeNull()
  })

  it('keeps the list and says so when a rescan fails', async () => {
    scan.mockRejectedValue(new Error('Failed to read SMS'))
    await renderScreen()
    await press('Rescan messages')

    expect(cards()).toHaveLength(3)
    expect(screen.getByLabelText('Couldn’t scan your messages')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Rescan messages' })).toBeEnabled()
  })

  it('goes back', async () => {
    await renderScreen()
    await press('Back')

    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('reads nothing when it opens for the first time, until Scan SMS', async () => {
    storage.remove(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT)
    stored = []
    found = [DEBIT]
    await renderScreen()
    expect(screen.getByText('Scan your messages')).toBeTruthy()
    expect(scan).not.toHaveBeenCalled()

    // Nor when it opens again.
    await screen.unmount()
    await renderScreen()
    expect(scan).not.toHaveBeenCalled()

    await press('Scan SMS')
    expect(scan).toHaveBeenCalledTimes(1)
    expect(cards()).toHaveLength(1)
    expect(screen.queryByText('Scan SMS')).toBeNull()
  })

  it('reads nothing when there are formats but no scan yet, as after an update, until Scan SMS', async () => {
    storage.remove(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT)
    await renderScreen()
    expect(cards()).toHaveLength(3)
    expect(scan).not.toHaveBeenCalled()

    await press(/Scan SMS$/)
    expect(scan).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('formats-not-scanned')).toBeNull()
  })

  it('shows the scan while it runs, never the empty state', async () => {
    stored = []
    scan.mockReturnValue(new Promise(() => {}))
    await renderScreen()
    await press('Scan SMS')

    expect(screen.getByLabelText('Looking for formats in your messages')).toBeTruthy()
    expect(screen.queryByText('No message formats yet')).toBeNull()
  })

  it('says when a scan found nothing, and scans again when asked', async () => {
    storage.remove(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT)
    stored = []
    await renderScreen()
    await press('Scan SMS')
    expect(screen.getByText('No message formats yet')).toBeTruthy()

    found = [DEBIT]
    await press('Scan SMS')
    expect(cards()).toHaveLength(1)
  })

  it('offers to try again when the first scan fails', async () => {
    stored = []
    found = [DEBIT]
    scan.mockRejectedValueOnce(new Error('Failed to read SMS'))
    await renderScreen()
    await press('Scan SMS')
    expect(screen.getByText('Something went wrong')).toBeTruthy()

    await press('Try again')
    expect(cards()).toHaveLength(1)
  })

  it.each([
    ['with formats', [DEBIT, CARD]],
    ['with none yet', []],
  ])('says that SMS access is off when it was taken away before the scan read: %s', async (_, formats) => {
    stored = formats
    scan.mockImplementation(async () => {
      setAccess(false)
      throw new Error('SMS permission not granted')
    })
    await renderScreen()
    await press(formats.length ? 'Rescan messages' : 'Scan SMS')

    expect(scan).toHaveBeenCalledTimes(1)
    expect(screen.getByText(/^SMS access is off/)).toBeTruthy()
    expect(screen.queryByText('Something went wrong')).toBeNull()
    expect(screen.queryByLabelText('Couldn’t scan your messages')).toBeNull()
  })

  it('offers to try again when the formats cannot be read', async () => {
    jest.mocked(fetchMessageFormats).mockRejectedValueOnce(new Error('disk'))
    await renderScreen()
    expect(screen.getByText('Something went wrong')).toBeTruthy()

    await press('Try again')
    expect(cards()).toHaveLength(3)
    expect(scan).not.toHaveBeenCalled()
  })

  describe('on the tour', () => {
    let stopMeasuring: () => void
    const tip = () => useTourStore.getState().tip

    beforeEach(() => {
      showTip('formats')
      stopMeasuring = answerMeasure({
        'formats-tour': { x: 0, y: 0, width: 412, height: 915 },
        'formats-card-0': { x: 20, y: 250, width: 372, height: 190 },
      })
    })

    afterEach(() => {
      stopMeasuring()
      endTour()
    })

    it('goes on to the add button on Home', async () => {
      await renderScreen()
      await press('Next')

      expect(mockRouter.dismissTo).toHaveBeenCalledWith('/')
      await screen.unmount()
      expect(tip()).toBe('add')
    })

    it('stays on the formats after Skip', async () => {
      await renderScreen()
      await press('Skip')

      expect(tip()).toBeNull()
      expect(cards()).toHaveLength(3)
      expect(mockRouter.dismissTo).not.toHaveBeenCalled()
    })

    it('opens the format it points at, and ends', async () => {
      await renderScreen()
      await fireEvent.press(screen.getByTestId('formats-tour-anchor'))

      expect(mockRouter.push).toHaveBeenCalledWith({
        pathname: '/(shared)/pattern-review',
        params: { patternId: DEBIT.id },
      })
      expect(tip()).toBeNull()
    })

    it('shows the tip once the first scan has found a format', async () => {
      storage.remove(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT)
      stored = []
      found = [DEBIT]
      await renderScreen()
      expect(screen.queryByTestId('formats-tour-tip')).toBeNull()

      await press('Scan SMS')
      expect(screen.getByTestId('formats-tour-tip')).toBeTruthy()
    })

    it('leaves Android Back alone while another screen is on top, and shows the tip after it', async () => {
      const listen = jest.spyOn(BackHandler, 'addEventListener').mockClear()
      mockIsFocused = false
      await renderScreen()
      expect(cards()).toHaveLength(3)
      expect(screen.queryByTestId('formats-tour')).toBeNull()
      expect(listen).not.toHaveBeenCalled()

      mockIsFocused = true
      await act(async () => showTip('add'))
      await act(async () => showTip('formats'))
      expect(screen.getByTestId('formats-tour-tip')).toBeTruthy()
    })

    it('forgets a tip that never showed when the screen closes', async () => {
      stored = []
      await renderScreen()
      expect(screen.queryByTestId('formats-tour')).toBeNull()
      await screen.unmount()

      expect(tip()).toBeNull()
    })
  })

  it('shows no tip outside the tour', async () => {
    await renderScreen()
    expect(screen.queryByTestId('formats-tour')).toBeNull()
  })

  describe('with SMS access off', () => {
    beforeEach(() => setAccess(false))

    it('explains it and does not scan; once it is allowed, it scans', async () => {
      stored = []
      found = [DEBIT]
      jest.mocked(allowSmsAccess).mockResolvedValue(true)
      await renderScreen()

      expect(screen.getByText('SMS access is off')).toBeTruthy()
      expect(screen.queryByText(/something went wrong|error/i)).toBeNull()
      expect(scan).not.toHaveBeenCalled()

      await press('Allow SMS access')
      expect(scan).toHaveBeenCalled()
      expect(cards()).toHaveLength(1)
    })

    it('stays as it is when access is refused', async () => {
      stored = []
      jest.mocked(allowSmsAccess).mockResolvedValue(false)
      await renderScreen()
      await press('Allow SMS access')

      expect(screen.getByText('SMS access is off')).toBeTruthy()
      expect(scan).not.toHaveBeenCalled()
    })

    it('keeps the formats, and Rescan asks for access first', async () => {
      jest.mocked(allowSmsAccess).mockResolvedValue(true)
      await renderScreen()
      expect(cards()).toHaveLength(3)
      expect(screen.getByTestId('formats-sms-banner')).toBeTruthy()

      await press('Rescan messages')
      expect(allowSmsAccess).toHaveBeenCalledTimes(1)
      expect(scan).toHaveBeenCalledTimes(1)
      expect(screen.queryByTestId('formats-sms-banner')).toBeNull()
    })
  })
})
