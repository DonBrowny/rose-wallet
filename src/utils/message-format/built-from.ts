const NUMBERS = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']

/** What a format's template was built from: the note under it (18). `examples` is how many tagged messages are kept. */
export function builtFromNote(examples: number): string {
  if (examples === 0) return 'Built from examples you tagged earlier.'
  if (examples === 1) return 'Built from the example you tagged. Numbers and dates in it are read as values.'
  const count = NUMBERS[examples - 2] ?? examples
  return `Built from the ${count} examples you tagged. Anything that changed between them is read as a value.`
}

/** The note under the template of a format Rose approved by itself (#282). */
export const ROSE_APPROVED_NOTE = 'Rose uses this format because you added 3 expenses that it had read right.'

/** The note under the template of a format that no longer reads its newest messages (#283). */
export const STOPPED_READING_NOTE =
  'Rose can’t read the newest 3 messages in this format. Tap Redo to teach it the new words.'
