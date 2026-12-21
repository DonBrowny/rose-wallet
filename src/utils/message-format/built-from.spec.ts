import { builtFromNote } from './built-from'

describe('builtFromNote', () => {
  it.each([
    [3, 'Built from the three examples you tagged. Anything that changed between them is read as a value.'],
    [2, 'Built from the two examples you tagged. Anything that changed between them is read as a value.'],
    [1, 'Built from the one example you tagged. Numbers and dates in it are read as values.'],
    [0, 'Built from the examples you tagged. Anything that changed between them is read as a value.'],
  ])('%d examples', (examples, note) => {
    expect(builtFromNote(examples)).toBe(note)
  })
})
