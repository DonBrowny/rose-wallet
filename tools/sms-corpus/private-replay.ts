import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join, sep } from 'node:path'
import { COUNT_RULES, countReadings, readMessages, type Count, type CountKey } from './count-reading'
import { MESSAGE_CLASSES, type LabelledMessage } from './labelled-message'
import { countTable } from './report'

/** The environment variable that names the folder of a labelled inbox. */
export const INBOX_VARIABLE = 'ROSE_LABELLED_INBOX'
/** The file in that folder: an array of LabelledMessage. */
export const INBOX_FILE = 'messages.json'
/** An optional file beside it: limits for some counts, by their keys in COUNT_RULES. */
export const LIMITS_FILE = 'limits.json'

export type ReplayResult = { status: 'skipped'; why: string } | { status: 'ran'; report: string }

/**
 * An error that says only what it is given here. Nothing of a message, a sender, a merchant or an id may reach it: it
 * is printed, and a failing run is printed too.
 */
export class ReplayError extends Error {
  name = 'ReplayError'
}

function isInside(folder: string, root: string): boolean {
  return folder === root || folder.startsWith(root + sep)
}

/** The path as the file system has it: links followed, and each name in its stored case (macOS ignores case). */
function realPath(path: string): string {
  return realpathSync.native(path)
}

/** A folder that is in a git checkout: itself or a folder above it has `.git`. */
function isInCheckout(folder: string): boolean {
  for (let at = folder; ; at = dirname(at)) {
    if (existsSync(join(at, '.git'))) return true
    if (dirname(at) === at) return false
  }
}

/**
 * Refuses a labelled inbox that lies in this repository or any other checkout, also through a link, another case of
 * its path, or a file of it that is a link into the repository.
 */
function refuseInsideRepository(folder: string, repositoryRoot: string) {
  const root = realPath(repositoryRoot)
  const real = realPath(folder)
  const files = [INBOX_FILE, LIMITS_FILE].map((name) => join(folder, name)).filter((path) => existsSync(path))
  if (isInside(real, root) || files.some((path) => isInside(realPath(path), root))) {
    throw new ReplayError(
      `The folder in ${INBOX_VARIABLE} is inside the repository. A labelled inbox stays outside it.`
    )
  }
  if (isInCheckout(real)) {
    throw new ReplayError(
      `The folder in ${INBOX_VARIABLE} is in a git checkout. A labelled inbox stays outside every one.`
    )
  }
}

function isLabelledMessage(value: unknown): value is LabelledMessage {
  if (typeof value !== 'object' || value === null) return false
  const row = value as Record<string, unknown>
  const optional = (key: string, type: string) =>
    row[key] === undefined || row[key] === null || typeof row[key] === type
  return (
    typeof row.id === 'string' &&
    typeof row.body === 'string' &&
    MESSAGE_CLASSES.includes(row.class as LabelledMessage['class']) &&
    optional('amount', 'number') &&
    optional('currency', 'string') &&
    optional('merchant', 'string') &&
    optional('reference', 'string') &&
    optional('account', 'string')
  )
}

function readJson(path: string, what: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    throw new ReplayError(`${what} can't be read as JSON.`)
  }
}

function readInbox(folder: string): LabelledMessage[] {
  const rows = readJson(join(folder, INBOX_FILE), INBOX_FILE)
  if (!Array.isArray(rows)) throw new ReplayError(`${INBOX_FILE} is not an array.`)
  const wrong = rows.filter((row) => !isLabelledMessage(row)).length
  if (wrong)
    throw new ReplayError(`${wrong} of ${rows.length} rows of ${INBOX_FILE} are not labelled messages (README.md).`)
  if (new Set(rows.map(({ id }) => id)).size !== rows.length)
    throw new ReplayError(`The ids in ${INBOX_FILE} are not unique.`)
  return rows
}

function readLimits(folder: string): Partial<Record<CountKey, number>> {
  const path = join(folder, LIMITS_FILE)
  if (!existsSync(path)) return {}
  const limits = readJson(path, LIMITS_FILE)
  if (typeof limits !== 'object' || limits === null || Array.isArray(limits)) {
    throw new ReplayError(`${LIMITS_FILE} is not an object.`)
  }
  for (const [key, value] of Object.entries(limits)) {
    if (!(key in COUNT_RULES) || typeof value !== 'number') {
      throw new ReplayError(`${LIMITS_FILE} has a key that is no count, or a limit that is no number.`)
    }
  }
  return limits as Partial<Record<CountKey, number>>
}

/** Counts only: no bank, no id. */
function countsOnly(counts: readonly Count[]): Count[] {
  return counts.map((count) => ({ ...count, byBank: {}, wrongSide: [] }))
}

/**
 * Runs the public count over a labelled inbox outside the repository, and gives counts only. Skipped when `folder` is
 * not given or not there. Refuses a folder inside `repositoryRoot` or any git checkout.
 */
export function replayPrivateInbox(folder: string | undefined, repositoryRoot: string): ReplayResult {
  if (!folder) return { status: 'skipped', why: `${INBOX_VARIABLE} is not set` }
  if (!existsSync(folder)) return { status: 'skipped', why: `the folder in ${INBOX_VARIABLE} is not there` }
  refuseInsideRepository(folder, repositoryRoot)
  const messages = readInbox(folder)
  const limits = readLimits(folder)

  let counts: Count[]
  try {
    counts = countsOnly(countReadings(readMessages(messages)))
  } catch (error) {
    // Its message could quote a message.
    throw new ReplayError(`Rose's reading failed on the labelled inbox (${(error as Error)?.name ?? 'error'}).`)
  }
  const report = countTable(`Rose's reading of ${messages.length} labelled messages (private replay)`, counts)
  const worse = counts.filter((count) => {
    const limit = limits[count.key]
    if (limit === undefined) return false
    return count.side === 'at least' ? count.count < limit : count.count > limit
  })
  if (worse.length) {
    const lines = worse.map(
      (count) => `${count.key}: ${count.count} of ${count.of}, limit ${count.side} ${limits[count.key]}`
    )
    throw new ReplayError(`${report}\n\nWorse than ${LIMITS_FILE}:\n${lines.join('\n')}`)
  }
  return { status: 'ran', report }
}
