/** "1 message", "1,284 messages". */
export function countLabel(count: number, noun: string): string {
  return `${count.toLocaleString('en-IN')} ${noun}${count === 1 ? '' : 's'}`
}
