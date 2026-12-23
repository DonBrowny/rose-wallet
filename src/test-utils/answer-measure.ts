import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native'

// Jest's View and Text share one mock `measure`, which never answers. With the New Architecture, `measure` answers at
// once in a layout effect: this makes it do so for the views named here by testID.
const nativeMethods = jest.requireActual('@react-native/jest-preset/jest/MockNativeMethods').default as {
  measure: jest.Mock
}

export interface ScreenBox {
  /** On the screen. */
  x: number
  y: number
  width: number
  height: number
}

/** A box, or how it follows from the style the view has when it is measured. */
type Answer = ScreenBox | ((style: ViewStyle) => ScreenBox) | undefined

/** `boxes` may be changed later: the next measure answers with the new box. Returns a function that stops it. */
export function answerMeasure(boxes: Record<string, Answer>): () => void {
  nativeMethods.measure.mockImplementation(function (
    this: { props: { testID?: string; style?: StyleProp<ViewStyle> } },
    callback: (...box: number[]) => void
  ) {
    const answer = boxes[this.props.testID ?? '']
    const box = typeof answer === 'function' ? answer(StyleSheet.flatten(this.props.style) ?? {}) : answer
    if (box) callback(0, 0, box.width, box.height, box.x, box.y)
  })
  return () => nativeMethods.measure.mockReset()
}
