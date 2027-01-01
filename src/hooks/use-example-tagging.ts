import {
  activeField,
  canTag,
  messageWords,
  prefillTags,
  tagValues,
  tapWord,
  type ExampleTags,
  type TagField,
  type TagValues,
} from '@/utils/message-format/example-tags'
import { useCallback, useState } from 'react'

/** A message to tag, with what the app already read from it. */
export interface TaggingExample {
  body: string
  amount?: number
  merchant?: string
}

interface TaggingState {
  index: number
  tags: ExampleTags[]
  picked?: TagField
}

/**
 * The taps on the examples of a format, one example at a time. Each starts with what the app read. A tap on the
 * amount moves on to the merchant; the merchant stays active, so its next word can join it.
 */
export function useExampleTagging(examples: readonly TaggingExample[]) {
  const [state, setState] = useState<TaggingState>(() => ({
    index: 0,
    tags: examples.map(({ body, amount, merchant }) => prefillTags(body, messageWords(body), { amount, merchant })),
  }))
  const { index, picked } = state
  const tags = state.tags[index] ?? {}
  const active = activeField(tags, picked)

  function tap(word: number) {
    const body = examples[index]?.body ?? ''
    if (!active || !canTag(messageWords(body), tags, active, word)) return
    setState((current) => ({
      ...current,
      tags: current.tags.map((each, at) => (at === current.index ? tapWord(each, active, word) : each)),
      picked: active === 'merchant' ? 'merchant' : undefined,
    }))
  }

  const last = examples.length - 1
  const go = useCallback(
    (step: number) =>
      setState((current) => ({
        ...current,
        index: Math.max(0, Math.min(last, current.index + step)),
        picked: undefined,
      })),
    [last]
  )
  const next = useCallback(() => go(1), [go])
  /** Opens an example by its index, with its taps as they are. */
  const show = useCallback(
    (at: number) => setState((current) => ({ ...current, index: Math.max(0, Math.min(last, at)), picked: undefined })),
    [last]
  )
  const back = useCallback(() => go(-1), [go])

  /** What each example's tags stand for. */
  function values(): TagValues[] {
    return examples.map(({ body }, at) => tagValues(body, messageWords(body), state.tags[at] ?? {}))
  }

  return {
    index,
    tags,
    active,
    tap,
    pick: (field: TagField) => setState((current) => ({ ...current, picked: field })),
    next,
    back,
    show,
    values,
  }
}
