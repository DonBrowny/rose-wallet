import { useState } from 'react'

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
 * nothing; any other (Clear, a chosen category) replaces the text. The owner has to take what is typed as it is: one
 * that keeps its old value is not seen.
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

  function changeText(text: string) {
    setState((current) => ({ ...current, text, pending: [...current.pending, text] }))
    onChangeText?.(text)
  }

  return { text: state.text, changeText }
}
