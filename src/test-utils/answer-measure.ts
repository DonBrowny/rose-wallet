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

/** `boxes` may be changed later: the next measure answers with the new box. Returns a function that stops it. */
export function answerMeasure(boxes: Record<string, ScreenBox | undefined>): () => void {
  nativeMethods.measure.mockImplementation(function (
    this: { props: { testID?: string } },
    callback: (...box: number[]) => void
  ) {
    const box = boxes[this.props.testID ?? '']
    if (box) callback(0, 0, box.width, box.height, box.x, box.y)
  })
  return () => nativeMethods.measure.mockReset()
}
