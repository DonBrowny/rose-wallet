// What `--changed` prints: which flows run, and why.
import type { MaestroJob } from '../maestro-cli'
import type { Selection } from './select-changed'

/** Reasons of one flow that are written out; the rest are counted. */
const MOST_REASONS = 2
const MOST_FILES = 20

function listed(items: readonly string[], most: number): string {
  const rest = items.length - most
  return [...items.slice(0, most), ...(rest > 0 ? [`and ${rest} more`] : [])].join(', ')
}

const count = (number: number, one: string) => `${number} ${one}${number === 1 ? '' : 's'}`

export interface SelectionLinesOptions {
  job: MaestroJob
  /** Left when a name filter was given as well. */
  flows: readonly string[]
  base: string
  since: string
  changed: number
}

export function selectionLines(
  selection: Selection,
  { job, flows, base, since, changed }: SelectionLinesOptions
): string[] {
  const { global, unmapped, notTested, total } = selection
  const picked = selection.flows.filter(({ flow }) => flows.includes(flow))
  const leftOut = selection.flows.length - picked.length
  const width = Math.max(...picked.map(({ flow }) => flow.length), 0)
  const kind = job === 'screens' ? 'screen flow' : 'visual flow'
  const isMapWhole = global.length === 0
  return [
    `${count(changed, 'changed file')} since ${base} (${since.slice(0, 8)}), ${notTested.length} of them specs, documents and the like.`,
    ...(isMapWhole ? [] : [`Every ${kind} is touched:`]),
    ...global.slice(0, MOST_FILES).map(({ file, why }) => `  ${file} (${why})`),
    ...(global.length > MOST_FILES ? [`  and ${global.length - MOST_FILES} more`] : []),
    ...(isMapWhole && unmapped.length
      ? [
          `No ${kind} runs these, as far as the code tells:`,
          ...unmapped.slice(0, MOST_FILES).map((file) => `  ${file}`),
          ...(unmapped.length > MOST_FILES ? [`  and ${unmapped.length - MOST_FILES} more`] : []),
        ]
      : []),
    `${picked.length} of ${count(total, kind)} to run${picked.length ? ':' : '.'}`,
    ...picked.map(({ flow, reasons }) =>
      isMapWhole ? `  ${flow.padEnd(width)}  ${listed(reasons, MOST_REASONS)}` : `  ${flow}`
    ),
    ...(leftOut ? [`${count(leftOut, 'more flow')} touched, left out by the names given.`] : []),
  ]
}
