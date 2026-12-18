import { measureNow } from './measure-now'

type MeasureCallback = (x: number, y: number, width: number, height: number, pageX: number, pageY: number) => void

function viewMeasuring(...values: [number, number, number, number, number, number]) {
  return { measure: jest.fn((callback: MeasureCallback) => callback(...values)) }
}

describe('measureNow', () => {
  it('calls back with the box, relative to the parent and to the screen', () => {
    const onBox = jest.fn()

    measureNow(viewMeasuring(4, 8, 120, 38, 20, 300), onBox)

    expect(onBox).toHaveBeenCalledWith({ x: 4, y: 8, width: 120, height: 38, pageX: 20, pageY: 300 })
  })

  it('does not call back for a view that is not laid out (no size)', () => {
    const onBox = jest.fn()

    measureNow(viewMeasuring(0, 0, 0, 0, 0, 0), onBox)

    expect(onBox).not.toHaveBeenCalled()
  })

  it('does nothing without a view, or where measure never answers', () => {
    const onBox = jest.fn()

    measureNow(null, onBox)
    measureNow(undefined, onBox)
    measureNow({ measure: jest.fn() }, onBox)

    expect(onBox).not.toHaveBeenCalled()
  })
})
