import { MORE_SWIGGY } from '@/gallery/sample-more-spends'
import { APOLLO, PVR, SPENDS, SWIGGY, UNKNOWN } from '@/gallery/sample-spends'
import { renderHook } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { useAnnounceTopCard } from './use-announce-top-card'
import { useIsScreenFocused } from './use-is-screen-focused'

jest.mock('./use-is-screen-focused', () => ({ useIsScreenFocused: jest.fn() }))

type Props = Parameters<typeof useAnnounceTopCard>[0]

const OFFER = '9 more from Swiggy. ₹3,870 in total. Category Food & dining'
const END = 'Queue clear. Nothing left to review.'

let said: string[]
beforeEach(() => {
  said = []
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation((text) => said.push(text))
  jest.mocked(useIsScreenFocused).mockReturnValue(true)
})
afterEach(() => jest.restoreAllMocks())

/** What was said since the last time. */
const heard = () => said.splice(0)

async function start(props: Partial<Props> = {}) {
  let current: Props = { mode: 'cards', spends: SPENDS, done: null, ...props }
  const hook = await renderHook(useAnnounceTopCard, { initialProps: current })
  return (change: Partial<Props>) => hook.rerender((current = { ...current, ...change }))
}

it('says nothing of the first card, nor while nothing has changed', async () => {
  const change = await start({ spends: undefined })
  await change({ spends: SPENDS })
  await change({ spends: [...SPENDS] })
  expect(heard()).toEqual([])
})

it('says the merchant, the amount and how many are left once for each card that comes on top', async () => {
  const change = await start()
  await change({ spends: [APOLLO, PVR], done: {} })
  expect(heard()).toEqual(['Apollo Pharmacy, ₹385. 2 left'])
  await change({ spends: [UNKNOWN], done: {} })
  expect(heard()).toEqual(['Unknown, ₹99.50. 1 left'])
  // Undo.
  await change({ spends: [PVR, UNKNOWN], done: null })
  expect(heard()).toEqual(['PVR Cinemas, ₹940. 2 left'])
})

it('says the card again when Undo brings spends back under it', async () => {
  const change = await start({ spends: [SWIGGY] })
  await change({ spends: [SWIGGY, APOLLO, PVR] })
  expect(heard()).toEqual(['Swiggy Instamart, ₹642. 3 left'])
})

it('says nothing of another category or merchant on the same card', async () => {
  const change = await start()
  await change({ spends: [{ ...SWIGGY, merchant: 'Swiggy', category: PVR.category }, APOLLO, PVR] })
  expect(heard()).toEqual([])
})

it('says first what the action did, where the next card does not show it, and only once', async () => {
  const change = await start()
  const done = { told: 'Already recorded' }
  // It is known before the queue has changed.
  await change({ done })
  expect(heard()).toEqual([])
  await change({ spends: [APOLLO, PVR] })
  expect(heard()).toEqual(['Already recorded. Apollo Pharmacy, ₹385. 2 left'])
  await change({ spends: [PVR] })
  expect(heard()).toEqual(['PVR Cinemas, ₹940. 1 left'])
})

it('says the offer once when it comes on top, in place of the spend under it, then the spend', async () => {
  const change = await start()
  await change({ spends: [APOLLO, PVR], offer: MORE_SWIGGY })
  await change({ offer: { ...MORE_SWIGGY } })
  expect(heard()).toEqual([OFFER])
  await change({ offer: undefined })
  expect(heard()).toEqual(['Apollo Pharmacy, ₹385. 2 left'])
})

it('says that nothing is left, after what the last action did, and that a scan found nothing', async () => {
  const change = await start({ spends: [SWIGGY] })
  await change({ spends: [], end: END, done: { told: 'It stays deleted' } })
  expect(heard()).toEqual([`It stays deleted. ${END}`])

  await start({ spends: [], end: 'Nothing new. Rose found no new spends in your messages.' })
  expect(heard()).toEqual(['Nothing new. Rose found no new spends in your messages.'])
  await start({ spends: [] })
  expect(heard()).toEqual([])
})

it('says only the offers and the end in the list', async () => {
  const change = await start({ mode: 'list' })
  await change({ spends: [APOLLO, PVR], done: { told: 'Already recorded' } })
  expect(heard()).toEqual([])
  await change({ offer: MORE_SWIGGY })
  await change({ offer: { ...MORE_SWIGGY, count: 8 } })
  expect(heard()).toEqual([OFFER, OFFER.replace('9', '8')])
  await change({ offer: undefined })
  expect(heard()).toEqual([])
  await change({ spends: [], end: END })
  expect(heard()).toEqual([END])
})

it('says nothing when the view changes, nor what was done in the other one', async () => {
  const change = await start({ mode: 'list', offer: MORE_SWIGGY })
  await change({ done: { told: 'Already recorded' } })
  await change({ mode: 'cards' })
  await change({ mode: 'list' })
  await change({ mode: 'cards' })
  expect(heard()).toEqual([])
  await change({ offer: undefined })
  expect(heard()).toEqual(['Swiggy Instamart, ₹642. 3 left'])
})

it('says nothing of what changes while another screen lies over this one, also once it is back', async () => {
  const change = await start()
  jest.mocked(useIsScreenFocused).mockReturnValue(false)
  await change({ spends: [UNKNOWN, ...SPENDS] })
  jest.mocked(useIsScreenFocused).mockReturnValue(true)
  await change({})
  expect(heard()).toEqual([])
  await change({ spends: SPENDS })
  expect(heard()).toEqual(['Swiggy Instamart, ₹642. 3 left'])
})
