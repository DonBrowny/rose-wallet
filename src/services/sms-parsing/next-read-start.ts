/**
 * How far before the last read the next one starts. Android stores a message some seconds after it dates it, longer
 * on a busy phone. It dates it by when it came in, but the phone's messages app sets that date, and one may use the
 * time the bank sent it: then a message is as old as the phone was off or without signal, and a network rarely keeps
 * one for longer than three days. Three days also cover a phone clock that was wrong by up to that much.
 * Not by inbox id: Android gives the id of a deleted newest message to the next one.
 */
const OVERLAP_MS = 3 * 24 * 60 * 60 * 1000

/**
 * Where the next read of the inbox starts, by message date, or undefined to read as the first time. That is for no
 * read yet, and for one that lies ahead of `now`: the phone's clock was set back, so its time says nothing.
 * Messages read again are left out by SmsSyncService.
 */
export function nextReadStart(lastReadAt: number | undefined, now: number): number | undefined {
  if (lastReadAt === undefined || lastReadAt > now) return undefined
  return lastReadAt - OVERLAP_MS
}
