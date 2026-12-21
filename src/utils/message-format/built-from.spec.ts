import { builtFromNote } from './built-from'

const several = (count: string) =>
  `Built from the ${count} examples you tagged. Anything that changed between them is read as a value.`

describe('builtFromNote', () => {
  it.each([
    [0, 'Built from examples you tagged earlier.'],
    [1, 'Built from the example you tagged. Numbers and dates in it are read as values.'],
    [2, several('two')],
    [3, several('three')],
    [9, several('nine')],
    [10, several('10')],
  ])('%d examples', (examples, note) => {
    expect(builtFromNote(examples)).toBe(note)
  })
})
