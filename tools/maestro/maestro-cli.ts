// Pure helpers for the local Maestro test jobs (`pnpm test:screens`, `test:visual`, `test:visual:update`).
// No device or file access here, so the specs can cover them.

import { parseDeviceSettings, type DeviceSettings } from '../device-data/device-settings'

/** The two Maestro jobs. Each has its flows in `.maestro/<job>`. Neither runs on GitHub CI. */
export const MAESTRO_JOBS = ['screens', 'visual'] as const
export type MaestroJob = (typeof MAESTRO_JOBS)[number]

/**
 * The flows of a job to run: top-level `.yaml` files whose name starts with one of the comma-separated
 * prefixes ("all" or none for every flow). A whole file name is that flow alone: "home" is also home-seeded.yaml, and
 * "home.yaml" is not. Files that start with "_" are subflows, run only by other flows.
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

/** The command that runs just these flows again. Whole file names: a prefix could match more flows. */
export function rerunCommand(options: {
  job: MaestroJob
  flows: readonly string[]
  record?: boolean
  serial?: string
  port?: number
}): string {
  const { job, flows, record, serial, port } = options
  return [
    `pnpm test:${job}${record ? ':update' : ''}`,
    flows.join(','),
    ...(serial ? ['-s', serial] : []),
    ...(port ? ['--port', String(port)] : []),
  ].join(' ')
}

export interface MaestroRun {
  flows: string[]
  serial?: string
  /** The Metro port the dev build runs on: flows that restart the app read it as METRO_PORT. Default 8081. */
  port?: number
  /** Where a flow has its messages sent while it runs (sms-server.ts): it reads this as SMS_URL. */
  smsUrl?: string
  /** Where a flow shares an image with Rose (share-server.ts): it reads this as SHARE_URL. */
  shareUrl?: string
  /** visual only: take the screenshots instead of comparing them. */
  record?: boolean
  testOutputDir?: string
}

/** The arguments of one `maestro` run. */
export function maestroArgs({ flows, serial, port, smsUrl, shareUrl, record, testOutputDir }: MaestroRun): string[] {
  return [
    ...(serial ? ['--device', serial] : []),
    'test',
    ...(port ? ['-e', `METRO_PORT=${port}`] : []),
    ...(smsUrl ? ['-e', `SMS_URL=${smsUrl}`] : []),
    ...(shareUrl ? ['-e', `SHARE_URL=${shareUrl}`] : []),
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
const SEED_LINE = /^#\s*seed:\s*(\S+)(\s+changes-data)?\s*$/m

export function flowSeed(content: string): string | undefined {
  return SEED_LINE.exec(content.split(/^---$/m)[0])?.[1]
}

/** `# seed: standard changes-data`: the flow changes the seeded data, so it gets a fresh load of its own. */
export function flowChangesSeed(content: string): boolean {
  return Boolean(SEED_LINE.exec(content.split(/^---$/m)[0])?.[2])
}

/**
 * The folders of `.maestro/files` a flow needs on the device: its `# files: <name>[,<name>]` line, before the `---`.
 * The runner copies them to the Downloads folder first, where the system file picker finds them.
 */
const FILES_LINE = /^#\s*files:\s*(\S+)\s*$/m

export function flowFiles(content: string): string[] {
  const names = FILES_LINE.exec(content.split(/^---$/m)[0])?.[1]
  return names ? names.split(',').filter(Boolean) : []
}

/**
 * The messages a flow needs in the phone's inbox: its `# sms: <name>` line, before the `---`. The runner sends the
 * messages of `.maestro/sms/<name>.json` to the emulator, in order, while the app is closed, then loads the flow's seed.
 * `# sms: <name> while-open`: the flow has them sent itself, with the app open (`.maestro/common/sms.js`).
 */
const SMS_LINE = /^#\s*sms:\s*(\S+)(\s+while-open)?\s*$/m

export function flowSms(content: string): { set: string; whileOpen: boolean } | undefined {
  const match = SMS_LINE.exec(content.split(/^---$/m)[0])
  return match ? { set: match[1], whileOpen: Boolean(match[2]) } : undefined
}

/**
 * Why a flow's `# sms:` line cannot work, or undefined. Loading a seed is what starts the app after the messages, and
 * a flow that has them sent while it runs needs a run of its own.
 */
export function smsLineProblem(name: string, content: string): string | undefined {
  const sms = flowSms(content)
  if (!sms) return undefined
  if (!flowSeed(content)) return `${name}: a "# sms:" line needs a "# seed: <name>" line too.`
  if (sms.whileOpen && !flowChangesSeed(content)) {
    return `${name}: "# sms: ${sms.set} while-open" needs "# seed: <name> changes-data".`
  }
  return undefined
}

/**
 * The images a flow shares with Rose: its `# share: <file>[,<file>]` line, before the `---`. They are files of
 * `.maestro/files/screenshots`, or `screen` for a picture the flow has taken itself. The runner shares one when the flow
 * asks for it (`.maestro/common/share.js`).
 */
const SHARE_LINE = /^#\s*share:\s*(\S+)\s*$/m

export function flowShare(content: string): string[] {
  const names = SHARE_LINE.exec(headerOf(content))?.[1]
  return names ? names.split(',').filter(Boolean) : []
}

/** Why a flow's `# share:` line cannot work, or undefined. It needs a run of its own, as the flow talks to the runner. */
export function shareLineProblem(name: string, content: string): string | undefined {
  if (!flowShare(content).length || (flowSeed(content) && flowChangesSeed(content))) return undefined
  return `${name}: a "# share:" line needs "# seed: <name> changes-data".`
}

/**
 * The phone a flow needs: its `# device: <setting>=<value> …` line, before the `---` (see device-settings.ts). The
 * runner makes the settings before it loads the seed and starts the app, and puts back what was there.
 */
const DEVICE_LINE = /^#\s*device:\s*(.+)$/m

/** Header lines are read before the `---` only. */
export const headerOf = (content: string) => content.split(/^---$/m)[0]

export function flowDevice(content: string): DeviceSettings {
  const settings = DEVICE_LINE.exec(headerOf(content))?.[1]
  return settings ? parseDeviceSettings(settings) : {}
}

/**
 * What comes after a flow that passed: its `# then: <setting>=<value> … <flow>` line. The runner leaves the app as the
 * flow left it, makes the settings, and runs the second flow, a file that starts with `_`. For what happens to the app
 * while it is in the background.
 */
const THEN_LINE = /^#\s*then:\s*(.+?)\s+(_\S+\.yaml)\s*$/m

export function flowThen(content: string): { settings: DeviceSettings; flow: string } | undefined {
  const match = THEN_LINE.exec(headerOf(content))
  return match ? { settings: parseDeviceSettings(match[1]), flow: match[2] } : undefined
}

/**
 * Why a flow's `# device:` or `# then:` line cannot work, or undefined. The settings are made for one flow, before the
 * seed starts the app, so it needs a load of its own.
 */
export function deviceLineProblem(name: string, content: string): string | undefined {
  const header = headerOf(content)
  const isThenMeant = /^#\s*then:/m.test(header)
  try {
    const then = flowThen(content)
    if (isThenMeant && !then) return `${name}: a "# then:" line is "# then: <setting>=<value> _<flow>.yaml".`
    if (!then && Object.keys(flowDevice(content)).length === 0) return undefined
  } catch (error) {
    return `${name}: ${(error as Error).message}`
  }
  if (flowSeed(content) && flowChangesSeed(content)) return undefined
  return `${name}: a "# device:" or "# then:" line needs "# seed: <name> changes-data".`
}

export interface FlowGroup {
  /** Load this seed first. undefined: run on the data the app has. */
  seed?: string
  flows: string[]
}

/**
 * The order to run flows in: those with no seed first, in one Maestro run, then one run per seed, by seed name.
 * A flow that changes the seeded data runs alone, on a fresh load, after the seed's other flows.
 */
export function groupFlowsBySeed(
  flows: readonly { name: string; seed?: string; changesData?: boolean }[]
): FlowGroup[] {
  const unseeded = flows.filter((flow) => !flow.seed).map((flow) => flow.name)
  const seeds = [...new Set(flows.flatMap((flow) => (flow.seed ? [flow.seed] : [])))].sort()
  return [
    ...(unseeded.length ? [{ flows: unseeded }] : []),
    ...seeds.flatMap((seed) => {
      const ofSeed = flows.filter((flow) => flow.seed === seed)
      const shared = ofSeed.filter((flow) => !flow.changesData).map((flow) => flow.name)
      return [
        ...(shared.length ? [{ seed, flows: shared }] : []),
        ...ofSeed.filter((flow) => flow.changesData).map((flow) => ({ seed, flows: [flow.name] })),
      ]
    }),
  ]
}
