// Pure helpers for the local Maestro test jobs (`pnpm test:screens`, `test:visual`, `test:visual:update`).
// No device or file access here, so the specs can cover them.

/** The two Maestro jobs. Each has its flows in `.maestro/<job>`. Neither runs on GitHub CI. */
export const MAESTRO_JOBS = ['screens', 'visual'] as const
export type MaestroJob = (typeof MAESTRO_JOBS)[number]

/**
 * The flows of a job to run: top-level `.yaml` files whose name starts with one of the comma-separated
 * prefixes ("all" or none for every flow). Files that start with "_" are subflows, run only by other flows.
 */
export function selectFlows(fileNames: readonly string[], filter?: string): string[] {
  const flows = fileNames.filter((name) => name.endsWith('.yaml') && !name.startsWith('_')).sort()
  if (!filter || filter === 'all') return flows

  const prefixes = filter
    .split(',')
    .map((prefix) => prefix.trim())
    .filter(Boolean)
  return flows.filter((name) => prefixes.some((prefix) => name.startsWith(prefix)))
}

export interface MaestroRun {
  flows: string[]
  serial?: string
  /** The Metro port the dev build runs on: flows that restart the app read it as METRO_PORT. Default 8081. */
  port?: number
  /** visual only: take the screenshots instead of comparing them. */
  record?: boolean
  testOutputDir?: string
}

/** The arguments of one `maestro` run. */
export function maestroArgs({ flows, serial, port, record, testOutputDir }: MaestroRun): string[] {
  return [
    ...(serial ? ['--device', serial] : []),
    'test',
    ...(port ? ['-e', `METRO_PORT=${port}`] : []),
    ...(record ? ['-e', 'RECORD=true'] : []),
    ...(testOutputDir ? ['--test-output-dir', testOutputDir] : []),
    ...flows,
  ]
}

/** A baseline's file name: `<storyId>-<theme>.png`, the name `_check-story.yaml` records and compares. */
export function isBaselineName(fileName: string): boolean {
  return /^[a-z0-9-]+--[a-z0-9-]+-(light|dark|extraDark)\.png$/.test(fileName)
}

/**
 * The seed a flow runs on: its `# seed: <name>` line, before the `---`. The runner loads that seed
 * (`pnpm device:data load <name>`) before the flow, which replaces the app's data. undefined for a flow
 * that works on any data.
 */
export function flowSeed(content: string): string | undefined {
  const header = content.split(/^---$/m)[0]
  return /^#\s*seed:\s*(\S+)\s*$/m.exec(header)?.[1]
}

export interface FlowGroup {
  /** Load this seed first. undefined: run on the data the app has. */
  seed?: string
  flows: string[]
}

/** The order to run flows in: those with no seed first, in one Maestro run, then one run per seed, by seed name. */
export function groupFlowsBySeed(flows: readonly { name: string; seed?: string }[]): FlowGroup[] {
  const unseeded = flows.filter((flow) => !flow.seed).map((flow) => flow.name)
  const seeds = [...new Set(flows.flatMap((flow) => (flow.seed ? [flow.seed] : [])))].sort()
  return [
    ...(unseeded.length ? [{ flows: unseeded }] : []),
    ...seeds.map((seed) => ({ seed, flows: flows.filter((flow) => flow.seed === seed).map((flow) => flow.name) })),
  ]
}
