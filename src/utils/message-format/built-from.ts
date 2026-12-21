const NUMBERS = ['', 'one', 'two', 'three']

/** What a format's template was built from: the note under it (18). `examples` is how many messages were tagged. */
export function builtFromNote(examples: number): string {
  if (examples === 1) return 'Built from the one example you tagged. Numbers and dates in it are read as values.'
  const count = NUMBERS[examples] ? `${NUMBERS[examples]} examples` : 'examples'
  return `Built from the ${count} you tagged. Anything that changed between them is read as a value.`
}
