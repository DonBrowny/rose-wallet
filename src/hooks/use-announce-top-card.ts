import type { MoreSpendsOffer, ReviewSpend } from '@/types/review-spend'
import { moreSpendsSummary, moreSpendsTitle } from '@/utils/expense/more-spends-text'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { useEffect, useRef } from 'react'
import { AccessibilityInfo } from 'react-native'
import { useIsScreenFocused } from './use-is-screen-focused'

interface TopCard {
  mode: 'cards' | 'list'
  /** The queue. Undefined while it loads. */
  spends?: ReviewSpend[]
  /** The offer on top of the spends. */
  offer?: MoreSpendsOffer
  /** What the screen says once nothing is left. */
  end?: string
  /** The last Add or Skip, and null after Undo: another object for each. */
  done?: { told?: string } | null
}

/**
 * Has TalkBack hear what an Add, a Skip or an Undo brought on top of the cards, in one announcement for each: what it
 * did, where that does not show; the offer, or the spend with how many are left; or that nothing is left. The buttons
 * stay where they are, so TalkBack's focus stays on them and would not come across the card. In the list, where the
 * focus is among the spends, it hears only an offer and the end.
 *
 * It follows what is on top, not the taps: one that failed changes nothing and says nothing.
 */
export function useAnnounceTopCard({ mode, spends, offer, end, done = null }: TopCard) {
  const isInFront = useIsScreenFocused()
  const isCards = mode === 'cards'
  const top = spends?.[0]
  const offerText = offer && `${moreSpendsTitle(offer)}. ${moreSpendsSummary(offer)}`
  let key: string | undefined
  if (top) key = isCards ? `${offerText ?? top.id}, ${spends?.length} left` : (offerText ?? 'spends')
  else if (spends) key = end ?? 'end'
  const heard = useRef<{ mode: TopCard['mode']; key?: string; done: TopCard['done'] }>({ mode, done })

  useEffect(() => {
    const before = heard.current
    if (before.mode === mode && before.key === key) return
    heard.current = { mode, key, done }
    // Neither the other view of the same spends, nor what changed while another screen lay over this one.
    if (before.mode !== mode || !isInFront) return
    // Nor the first card: the screen has just opened, and TalkBack reads it from its start.
    const isFirst = before.key === undefined
    if (top && isFirst) return

    const amount = top && formatCurrency(top.amount, !Number.isInteger(top.amount))
    const next = offerText ?? (top ? isCards && `${top.merchant}, ${amount}. ${spends?.length} left` : end)
    const told = isCards && done !== before.done && done?.told
    const text = [told, next].filter(Boolean).join('. ')
    if (text) AccessibilityInfo.announceForAccessibility(text)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the key says when what is on top is another
  }, [mode, key])
}
