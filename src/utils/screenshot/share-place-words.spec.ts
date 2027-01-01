import { leftOutNote, sharePlaceLabel } from './share-place-words'

describe('the label of a sheet of several', () => {
  it('names the image and how many there are', () => {
    expect(sharePlaceLabel({ position: 2, count: 4, shared: 4 })).toBe('Screenshot 2 of 4')
    expect(sharePlaceLabel({ position: 10, count: 10, shared: 14 })).toBe('Screenshot 10 of 10')
  })

  it('is not there for one image shared alone, as before', () => {
    expect(sharePlaceLabel({ position: 1, count: 1, shared: 1 })).toBeUndefined()
    expect(sharePlaceLabel(undefined)).toBeUndefined()
  })
})

describe('what Rose left out', () => {
  it('is said on the first sheet of more than ten', () => {
    expect(leftOutNote({ position: 1, count: 10, shared: 14 })).toBe('Only the first 10 of 14 are read.')
  })

  it('is not said again on the next ones, nor when nothing was left out', () => {
    expect(leftOutNote({ position: 2, count: 10, shared: 14 })).toBeUndefined()
    expect(leftOutNote({ position: 1, count: 10, shared: 10 })).toBeUndefined()
    expect(leftOutNote({ position: 1, count: 1, shared: 1 })).toBeUndefined()
    expect(leftOutNote(undefined)).toBeUndefined()
  })
})
