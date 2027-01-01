import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { act, renderHook } from '@testing-library/react-native'
import { useScanDue } from './use-scan-due'

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const SCANNED = new Date(2026, 7, 18, 9, 30).getTime()

interface Props {
  now: number
  granted?: boolean
}

function renderScanDue(props: Props) {
  jest.setSystemTime(props.now)
  return renderHook(({ now, granted }: Props) => useScanDue(new Date(now), granted), {
    initialProps: { granted: true, ...props },
  })
}

/** What scanMessages() writes after a good read. */
function scanAt(time: number) {
  storage.set(MMKV_KEYS.SMS.LAST_READ_AT, time)
  storage.remove(MMKV_KEYS.SMS.SCAN_DUE_DISMISSED_AT)
  storage.remove(MMKV_KEYS.SMS.SCAN_DUE_DISMISS_COUNT)
}

beforeEach(() => {
  jest.useFakeTimers({ now: SCANNED })
  storage.clearAll()
  scanAt(SCANNED)
})

afterEach(() => jest.useRealTimers())

describe('useScanDue', () => {
  it('never shows before a first scan', async () => {
    storage.remove(MMKV_KEYS.SMS.LAST_READ_AT)
    const { result } = await renderScanDue({ now: SCANNED + 400 * DAY })
    expect(result.current.ago).toBeNull()
  })

  it('shows from 72 hours after the last scan, as "3 days ago"', async () => {
    const { result, rerender } = await renderScanDue({ now: SCANNED + 72 * HOUR - MINUTE })
    expect(result.current.ago).toBeNull()

    await rerender({ now: SCANNED + 72 * HOUR + MINUTE, granted: true })
    expect(result.current.ago).toBe('3 days ago')

    await rerender({ now: SCANNED + 15 * DAY, granted: true })
    expect(result.current.ago).toBe('2 weeks ago')
  })

  it('is there when the app comes back after days, with the new day', async () => {
    const { result, rerender } = await renderScanDue({ now: SCANNED + HOUR })
    expect(result.current.ago).toBeNull()
    await rerender({ now: SCANNED + 5 * DAY, granted: true })
    expect(result.current.ago).toBe('5 days ago')
  })

  it('shows only with SMS access on, and not while access is unknown', async () => {
    const now = SCANNED + 5 * DAY
    expect((await renderScanDue({ now, granted: false })).result.current.ago).toBeNull()
    expect((await renderScanDue({ now, granted: undefined })).result.current.ago).toBeNull()
    expect((await renderScanDue({ now, granted: true })).result.current.ago).toBe('5 days ago')
  })

  it('shows nothing for a last scan in the future, as after the clock was set back', async () => {
    const { result } = await renderScanDue({ now: SCANNED - 5 * DAY })
    expect(result.current.ago).toBeNull()
  })

  it('stays after a read that failed, which leaves the last scan alone', async () => {
    const { result } = await renderScanDue({ now: SCANNED + 5 * DAY })
    // A failed read writes nothing: the value is the same.
    await act(() => storage.set(MMKV_KEYS.SMS.LAST_READ_AT, SCANNED))
    expect(result.current.ago).toBe('5 days ago')
  })

  it('goes as soon as a scan has read the inbox', async () => {
    const { result } = await renderScanDue({ now: SCANNED + 5 * DAY })
    expect(result.current.ago).toBe('5 days ago')
    await act(() => scanAt(SCANNED + 5 * DAY + MINUTE))
    expect(result.current.ago).toBeNull()
  })

  it('Not now hides it for three days, comes back on the fourth, and the third stays until the next scan', async () => {
    let time = SCANNED + 5 * DAY
    const { result, rerender } = await renderScanDue({ now: time })

    for (const comesBack of [true, true, false]) {
      expect(result.current.ago).not.toBeNull()
      await act(() => result.current.dismiss())
      expect(result.current.ago).toBeNull()

      await rerender({ now: time + 3 * DAY - MINUTE, granted: true })
      expect(result.current.ago).toBeNull()

      // The fourth day after it.
      time += 3 * DAY + HOUR
      jest.setSystemTime(time)
      await rerender({ now: time, granted: true })
      expect(result.current.ago !== null).toBe(comesBack)
    }

    await rerender({ now: time + 300 * DAY, granted: true })
    expect(result.current.ago).toBeNull()
  })

  it('lets a Not now run out when the clock was set back past it', async () => {
    const time = SCANNED + 10 * DAY
    const { result, rerender } = await renderScanDue({ now: time })
    await act(() => result.current.dismiss())
    expect(result.current.ago).toBeNull()

    // Set back a day: still more than 72 hours after the last scan, and the Not now lies in the future.
    jest.setSystemTime(time - DAY)
    await rerender({ now: time - DAY, granted: true })
    expect(result.current.ago).toBe('9 days ago')
  })

  it('counts the Not nows again after a scan', async () => {
    let time = SCANNED + 5 * DAY
    const { result, rerender } = await renderScanDue({ now: time })
    for (let i = 0; i < 2; i++) {
      await act(() => result.current.dismiss())
      time += 3 * DAY
      jest.setSystemTime(time)
      await rerender({ now: time, granted: true })
    }

    await act(() => scanAt(time))
    time += 4 * DAY
    jest.setSystemTime(time)
    await rerender({ now: time, granted: true })
    expect(result.current.ago).toBe('4 days ago')

    // Two more Not nows, and it still comes back: the count started again.
    for (let i = 0; i < 2; i++) {
      await act(() => result.current.dismiss())
      time += 3 * DAY
      jest.setSystemTime(time)
      await rerender({ now: time, granted: true })
      expect(result.current.ago).not.toBeNull()
    }
  })

  it('forgets everything with Reset app, as Rose is new', async () => {
    const { result, rerender } = await renderScanDue({ now: SCANNED + 5 * DAY })
    await act(() => result.current.dismiss())
    await act(() => storage.clearAll())
    await rerender({ now: SCANNED + 20 * DAY, granted: true })
    expect(result.current.ago).toBeNull()
    expect(storage.contains(MMKV_KEYS.SMS.SCAN_DUE_DISMISS_COUNT)).toBe(false)
  })
})
