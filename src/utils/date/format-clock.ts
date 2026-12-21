/** "9:12 AM". Newer ICU versions put a narrow no-break space before AM; this is a plain space. */
export function formatClock(date: Date): string {
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace('\u202f', ' ')
}
