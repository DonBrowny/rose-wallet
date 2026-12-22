import { useEffect, useState } from 'react'

/** With no key and no answer for this long, the owner has had its say: far longer than the portal takes. */
export const SETTLE_MS = 500

interface TypedText {
  /** What the input shows. */
  text: string | undefined
  /** The owner's value, as last received. */
  value: string | undefined
  /** Typed, and not come back from the owner yet, oldest first. */
  pending: readonly string[]
}

/**
 * The text of a controlled input whose owner answers late. A BottomSheet's content goes through a portal, which passes
 * a new `value` on one commit after the owner renders. Until then React Native sees the old value, writes it back into
 * the input, and a key pressed meanwhile is lost.
 *
 * So the input shows what was typed at once. A value from the owner that was typed before is that answer, and changes
 * nothing; any other (Clear, a chosen category) replaces the text.
 *
 * React can join several keys into one answer, so a text typed on the way ('' between two keys) may never come back,
 * and a Clear would then be taken for it. Once typing has stopped, the owner's value is the text, whatever it is.
 */
export function useTypedText(value: string | undefined, onChangeText: ((text: string) => void) | undefined) {
  const [state, setState] = useState<TypedText>({ text: value, value, pending: [] })

  if (value !== state.value) {
    const answered = value === undefined ? -1 : state.pending.indexOf(value)
    setState(
      answered === -1
        ? { text: value, value, pending: [] }
        : { text: state.text, value, pending: state.pending.slice(answered + 1) }
    )
  }

  const { pending } = state
  useEffect(() => {
    if (pending.length === 0) return
    const timer = setTimeout(() => setState((current) => ({ ...current, text: current.value, pending: [] })), SETTLE_MS)
    return () => clearTimeout(timer)
  }, [pending])

  function changeText(text: string) {
    setState((current) => ({ ...current, text, pending: [...current.pending, text] }))
    onChangeText?.(text)
  }

  return { text: state.text, changeText }
}
