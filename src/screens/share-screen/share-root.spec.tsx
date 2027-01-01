import { takeWaitingPhoto } from '@/services/receipts/take-photo'
import { queryClient } from '@/app-start/query-client'
import { getDrizzleDb } from '@/services/database/db'
import { readText } from '@/services/image-reader/image-reader'
import { runMigrations } from '@/services/migrations'
import * as roseShare from '@/services/share/rose-share'
import type { SharedImage } from '@/services/share/rose-share'
import { mockActiveTheme } from '@/test-utils/active-theme'
import { getByHostType } from '@/test-utils/host-queries'
import { paintSystem } from '@/theme/paint-system'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import type { BottomSheetModal, BottomSheetModalProps } from '@gorhom/bottom-sheet'
import { act, configure, fireEvent, render, screen } from '@testing-library/react-native'
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator'
import { readFileSync } from 'fs'
import { AppRegistry, BackHandler, StyleSheet } from 'react-native'
import { ShareRoot } from './share-root'

jest.mock('@/services/share/rose-share')
// What becomes of an image that is read: shared-payment.spec.tsx.
jest.mock('@/services/image-reader/image-reader')
jest.mock('rose-sms-reader', () => ({}))
jest.mock('@/services/receipts/take-photo', () => ({ takeWaitingPhoto: jest.fn(async () => null) }))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/migrations', () => ({ appMigrations: [], runMigrations: jest.fn() }))
jest.mock('drizzle-orm/expo-sqlite/migrator', () => ({ useMigrations: jest.fn() }))
jest.mock('@/theme/paint-system', () => ({ paintSystem: jest.fn() }))
// Drawn as a host element, which holds its props.
jest.mock('@/theme/theme-root/navigation-bar', () => ({ NavigationBar: 'NavigationBar' }))
jest.mock('expo-router/entry', () => ({}))

const share = jest.mocked(roseShare)
/** One image shared alone. */
const ALONE = { position: 1, count: 1, shared: 1 }

// The library's Jest mock draws a sheet where it stands and not in its host, so inside what an open sheet hides.
beforeAll(() => configure({ defaultIncludeHiddenElements: true }))

type Event = Parameters<typeof roseShare.onShareEvent>[0]
let listeners: { event: Event; listener: () => void }[]
const tell = (sent: Event) => listeners.filter(({ event }) => event === sent).forEach(({ listener }) => listener())

/** Another app shares this with Rose. */
async function shares(image: SharedImage) {
  share.getSharedImage.mockResolvedValue(image)
  await act(async () => tell('onShare'))
}

const send = (event: Event) => act(async () => tell(event))

async function open(image: SharedImage | null = { id: 'first', uri: 'file:///files/first', ...ALONE }) {
  share.getSharedImage.mockResolvedValue(image)
  await render(<ShareRoot />)
  await act(async () => {})
}

beforeEach(() => {
  jest.clearAllMocks()
  listeners = []
  share.keepSharedImage.mockReturnValue(() => {})
  share.onShareEvent.mockImplementation((event, listener) => {
    const added = { event, listener }
    listeners.push(added)
    return () => {
      listeners = listeners.filter((each) => each !== added)
    }
  })
  storage.clearAll()
  storage.set(MMKV_KEYS.APP.ONBOARDING_COMPLETED, true)
  jest.mocked(getDrizzleDb).mockReturnValue({} as never)
  jest.mocked(useMigrations).mockReturnValue({ success: true })
  jest.mocked(runMigrations).mockResolvedValue({ success: true })
  jest.mocked(readText).mockReturnValue(new Promise(() => {}))
})

afterEach(() => jest.restoreAllMocks())

/** The one header of the sheet. */
const expectTitle = (title: string) => {
  expect(screen.getAllByRole('header')).toHaveLength(1)
  expect(screen.getByRole('header', { name: title })).toBeTruthy()
}

describe('the sheet', () => {
  it('shows once the image is copied, and tells Android then', async () => {
    let arrive: (image: SharedImage) => void = () => {}
    share.getSharedImage.mockReturnValue(new Promise((resolve) => (arrive = resolve)))
    await render(<ShareRoot />)
    await act(async () => {})
    expect(screen.queryByTestId('screenshot-sheet')).toBeNull()
    expect(share.shareSheetShown).not.toHaveBeenCalled()

    await act(async () => arrive({ id: 'first', uri: 'file:///files/first', ...ALONE }))

    expectTitle('Reading the screenshot')
    expect(screen.getByText('On this phone. Nothing is sent anywhere.')).toBeTruthy()
    expect(share.shareSheetShown.mock.calls).toEqual([['first']])
  })

  it('is not there without a share', async () => {
    await open(null)

    expect(screen.queryByTestId('screenshot-sheet')).toBeNull()
  })

  it('stays when the image could not be asked for: the window has gone', async () => {
    share.getSharedImage.mockRejectedValue(new Error('no window'))
    await render(<ShareRoot />)
    await act(async () => {})

    expect(screen.queryByTestId('screenshot-sheet')).toBeNull()
  })

  const swipeDown = () =>
    act(() => {
      const [modal] = jest
        .requireMock<{ mountedBottomSheetModals: () => (BottomSheetModal & { props: BottomSheetModalProps })[] }>(
          '@gorhom/bottom-sheet'
        )
        .mountedBottomSheetModals()
      modal.dismiss()
    })

  it.each([
    ['Cancel', () => fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))],
    ['a tap outside', () => fireEvent.press(screen.getByTestId('screenshot-sheet-scrim'))],
    ['Android’s Back', () => send('onBack')],
    ['a swipe down', swipeDown],
  ])('closes, with its window, on %s', async (_, close) => {
    await open()
    await close()

    expect(share.nextShare.mock.calls).toEqual([['first']])
    expect(screen.queryByTestId('screenshot-sheet')).toBeNull()
  })

  it('starts anew for a second share, also after the first was closed', async () => {
    await open()
    await shares({ id: 'second', uri: null, ...ALONE })

    expectTitle('Couldn’t open the screenshot')
    expect(share.shareSheetShown.mock.calls).toEqual([['first'], ['second']])

    await send('onBack')
    expect(share.nextShare.mock.calls).toEqual([['second']])
    await shares({ id: 'third', uri: 'file:///files/third', ...ALONE })
    expectTitle('Reading the screenshot')
  })

  it('reads the image once, when the database is ready', async () => {
    jest.mocked(useMigrations).mockReturnValue({ success: false })
    await open()
    expectTitle('Reading the screenshot')
    expect(readText).not.toHaveBeenCalled()

    jest.mocked(useMigrations).mockReturnValue({ success: true })
    await screen.rerender(<ShareRoot />)
    await act(async () => {})
    expectTitle('Reading the screenshot')
    expect(jest.mocked(readText).mock.calls).toEqual([['file:///files/first']])
  })

  it('leaves the scrim to its window, which has drawn one before React was there', async () => {
    await open()

    const scrim = screen.getByTestId('screenshot-sheet-scrim')
    expect(StyleSheet.flatten(scrim.props.style)).not.toHaveProperty('backgroundColor')
  })
})

describe('what stands in the way', () => {
  it('is that Rose is not set up: nothing is read, and Rose can be opened', async () => {
    storage.clearAll()
    await open()

    expectTitle('Set up Rose first')
    await fireEvent.press(screen.getByRole('button', { name: 'Open Rose' }))

    expect(share.openRoseFromShare.mock.calls).toEqual([['first']])
    expect(share.closeShare).not.toHaveBeenCalled()
    expect(share.nextShare).not.toHaveBeenCalled()
  })

  it('is that the image could not be opened', async () => {
    await open({ id: 'first', uri: null, ...ALONE })

    expectTitle('Couldn’t open the screenshot')
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }))
    expect(share.nextShare.mock.calls).toEqual([['first']])
  })

  it.each([
    [
      'the database',
      'Database error: disk full',
      () =>
        jest.mocked(getDrizzleDb).mockImplementation(() => {
          throw new Error('disk full')
        }),
    ],
    [
      'a migration of the database',
      'Migration error: disk full',
      () => jest.mocked(useMigrations).mockReturnValue({ success: false, error: new Error('disk full') }),
    ],
    [
      'an app migration',
      'App migration error: category-look: disk full',
      () => jest.mocked(runMigrations).mockResolvedValue({ success: false, error: 'category-look: disk full' }),
    ],
  ])('is %s, with the reason', async (_, reason, fail) => {
    fail()
    await open()

    expectTitle('Something went wrong')
    expect(screen.getByText(reason)).toBeTruthy()
    expect(readText).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }))
    expect(share.closeShare.mock.calls).toEqual([['first']])
  })
})

describe('the root', () => {
  it('runs both sets of migrations, as Rose’s own does: a share can be the first start after an update', async () => {
    await open()

    expect(useMigrations).toHaveBeenCalled()
    expect(runMigrations).toHaveBeenCalledTimes(1)
  })

  it('leaves a photo of a receipt that waits alone: the camera can still be open behind the sheet', async () => {
    await open()

    expect(takeWaitingPhoto).not.toHaveBeenCalled()
  })

  it('takes the theme for the sheet and the buttons on it, and paints nothing of the other app’s', async () => {
    const theme = mockActiveTheme('light', { followsPhone: true })
    await open()
    expect(screen.getByTestId('share-theme:light')).toBeTruthy()
    expect(getByHostType('NavigationBar').props.style).toBe('dark')

    await theme.change('dark')

    expect(screen.getByTestId('share-theme:dark')).toBeTruthy()
    expect(getByHostType('NavigationBar').props.style).toBe('light')
    expect(paintSystem).not.toHaveBeenCalled()
  })

  // Its listeners are called in both roots, so Back would move the screens of Rose behind the other app.
  it('does not wait for Back in BackHandler to close', async () => {
    jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove: () => {} })
    await open()
    await send('onBack')

    expect(share.nextShare).toHaveBeenCalledTimes(1)
  })

  it('has the name that the native window starts, and Rose’s own query client', () => {
    const register = jest.spyOn(AppRegistry, 'registerComponent').mockImplementation((name) => name)
    jest.requireActual('../../../index')

    const kotlin = readFileSync(
      'modules/rose-share/android/src/main/java/expo/modules/roseshare/ShareActivity.kt',
      'utf8'
    )
    const [[name, component]] = register.mock.calls
    expect(kotlin).toContain(`const val COMPONENT = "${name}"`)
    expect(component()).toBe(ShareRoot)
    expect(jest.requireActual('@/app-start/query-client').queryClient).toBe(queryClient)
  })
})
