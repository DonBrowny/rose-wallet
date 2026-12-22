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
import { useState } from 'react'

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

  function go(to: number) {
    setState((current) => ({ ...current, index: Math.max(0, Math.min(examples.length - 1, to)), picked: undefined }))
  }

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
    next: () => go(index + 1),
    back: () => go(index - 1),
    values,
  }
}
