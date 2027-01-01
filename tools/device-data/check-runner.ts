// Named database checks (checks/), run against a copy of the app's database. Pure apart from the database
// handle: the specs run them against databases built in memory.
import type { DatabaseSync } from 'node:sqlite'
import { isDeepStrictEqual } from 'util'

export interface Assertion {
  name: string
  pass: boolean
  expected?: unknown
  actual?: unknown
}

/** Files copied out of the app's data folder for a check, by their place in it: `cache/exports/a.csv`. */
export type DeviceFiles = Readonly<Record<string, Buffer>>

/**
 * What Android says of itself (`readDumps()` in device.ts): its alarms and the notifications in the shade (`dumpsys`), and
 * the phone's time zone as an offset (`date +%z`: "+0530").
 */
export type DeviceDumpName = 'alarms' | 'notifications' | 'zone'
export type DeviceDumps = Readonly<Partial<Record<DeviceDumpName, string>>>

export interface Check {
  name: string
  description: string
  /** The seed and --at to load first (for the docs and the usage text). */
  setup: string
  /** Folders in the app's data folder (`cache/exports`) whose files the check reads, besides the database. */
  files?: readonly string[]
  /** What Android is asked about with `dumpsys`, besides the app's own data. */
  dumps?: readonly DeviceDumpName[]
  run: (db: DatabaseSync, files: DeviceFiles, dumps: DeviceDumps) => Assertion[]
}

/**
 * Plain data, as JSON has it: rows from node:sqlite (null-prototype objects, in Jest arrays from another realm)
 * compare equal to the same values written in a check.
 */
function plain(value: unknown): unknown {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value))
}

/** An assertion that `actual` deep-equals `expected`, as plain data. */
export function expectEqual(name: string, actual: unknown, expected: unknown): Assertion {
  return { name, pass: isDeepStrictEqual(plain(actual), plain(expected)), expected, actual }
}

/** An assertion that a list of problems is empty: each problem is a line of the diff. */
export function expectNone(name: string, problems: readonly string[]): Assertion {
  return { name, pass: problems.length === 0, expected: [], actual: problems }
}

const MAX_DIFF_LINES = 12

function show(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value)
}

/**
 * A short diff: for two lists, the entries that differ by position (- expected, + actual); otherwise both values.
 * At most MAX_DIFF_LINES lines.
 */
export function shortDiff(expectedValue: unknown, actualValue: unknown): string[] {
  const expected = plain(expectedValue)
  const actual = plain(actualValue)
  const lines: string[] = []
  if (Array.isArray(expected) && Array.isArray(actual)) {
    const length = Math.max(expected.length, actual.length)
    for (let i = 0; i < length; i++) {
      if (isDeepStrictEqual(expected[i], actual[i])) continue
      if (i < expected.length) lines.push(`- ${show(expected[i])}`)
      if (i < actual.length) lines.push(`+ ${show(actual[i])}`)
    }
  } else {
    lines.push(`- ${show(expected)}`, `+ ${show(actual)}`)
  }
  return lines.length > MAX_DIFF_LINES
    ? [...lines.slice(0, MAX_DIFF_LINES), `  … ${lines.length - MAX_DIFF_LINES} more lines`]
    : lines
}

/** PASS/FAIL lines, each FAIL followed by its short diff, indented. */
export function formatResults(check: string, assertions: readonly Assertion[]): string[] {
  return assertions.flatMap((assertion) =>
    assertion.pass
      ? [`PASS ${check}: ${assertion.name}`]
      : [
          `FAIL ${check}: ${assertion.name}`,
          ...shortDiff(assertion.expected, assertion.actual).map((line) => `    ${line}`),
        ]
  )
}

/** Runs a check. An error thrown by the check is one failed assertion, not a crash. */
export function runCheck(
  check: Check,
  db: DatabaseSync,
  files: DeviceFiles = {},
  dumps: DeviceDumps = {}
): { lines: string[]; passed: boolean } {
  let assertions: Assertion[]
  try {
    assertions = check.run(db, files, dumps)
  } catch (error) {
    assertions = [{ name: 'runs', pass: false, expected: 'no error', actual: (error as Error).message }]
  }
  return {
    lines: formatResults(check.name, assertions),
    passed: assertions.length > 0 && assertions.every((assertion) => assertion.pass),
  }
}
