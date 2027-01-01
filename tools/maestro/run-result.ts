// Which flows of one Maestro run failed, read from what Maestro leaves in its output folder:
// `<folder>/<time>/<flow's name>/commands.json`, the steps of the flow with how each one ended.
import * as fs from 'fs'
import * as path from 'path'
import { headerOf } from './maestro-cli'

interface Step {
  metadata?: { status?: string; depth?: number }
}

/** The name Maestro gives a flow: its `name:`, else its file name. */
export function flowTitle(file: string, content: string): string {
  const name = /^name:\s*(.+?)\s*$/m.exec(headerOf(content))?.[1]
  return name?.replace(/^(['"])(.*)\1$/, '$2') ?? path.basename(file, '.yaml')
}

/** Whether every step ended well. An optional step that failed is WARNED, and one inside it may say FAILED. */
export function hasPassed(commands: string | undefined): boolean {
  if (!commands) return false
  let steps: Step[]
  try {
    steps = JSON.parse(commands)
  } catch {
    return false
  }
  const ends = steps.filter(({ metadata }) => !metadata?.depth).map(({ metadata }) => metadata?.status)
  return ends.length > 0 && ends.every((status) => status !== 'FAILED' && status !== 'RUNNING' && status !== 'PENDING')
}

/**
 * The flows to run again after a run that failed: all but the ones that passed for certain. When Maestro says it failed
 * and every flow looks well, that is all of them.
 */
export function failedFlows(flows: readonly { file: string; title: string }[], outputDir: string): string[] {
  const commands = new Map<string, string>()
  for (const entry of fs.readdirSync(outputDir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || entry.name !== 'commands.json') continue
    commands.set(path.basename(entry.parentPath), fs.readFileSync(path.join(entry.parentPath, entry.name), 'utf8'))
  }
  const failed = flows.filter(({ title }) => !hasPassed(commands.get(title)))
  return (failed.length ? failed : flows).map(({ file }) => file)
}
