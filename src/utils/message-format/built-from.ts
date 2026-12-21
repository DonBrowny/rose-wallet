const NUMBERS = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']

/** What a format's template was built from: the note under it (18). `examples` is how many tagged messages are kept. */
export function builtFromNote(examples: number): string {
  if (examples === 0) return 'Built from examples you tagged earlier.'
  if (examples === 1) return 'Built from the example you tagged. Numbers and dates in it are read as values.'
  const count = NUMBERS[examples - 2] ?? examples
  return `Built from the ${count} examples you tagged. Anything that changed between them is read as a value.`
}
