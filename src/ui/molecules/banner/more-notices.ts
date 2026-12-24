/** What TalkBack reads after the front banner of a stack: "2 more notices". Nothing when it is the only one. */
export function moreNoticesLabel(count = 0): string | undefined {
  if (count <= 0) return undefined
  return `${count} more ${count === 1 ? 'notice' : 'notices'}`
}
