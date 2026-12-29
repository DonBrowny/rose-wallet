// What `--changed` reads from the working folder: which files changed, and the code and flows as they are now.
import { execFileSync } from 'child_process'
import * as fs from 'fs'
import * as path from 'path'
import type { Repository } from './select-changed'
import { readSource } from './source-graph'

export const DEFAULT_BASE = 'origin/main'

/** The folders and files with code the app, the gallery or the runner loads. */
const CODE = ['src', 'modules', 'tools', '.rnstorybook', 'index.ts', 'app.config.ts']
const isTest = (file: string) => /\.spec\.[jt]sx?$|^src\/test-utils\//.test(file)
const isText = (file: string) => /\.(ts|tsx|js|jsx)$/.test(file)

/** Paths as git gives them with -z: nothing quoted, whatever is in a name. */
export const splitPaths = (output: string) => output.split('\0').filter(Boolean)

function git(root: string, args: string[]): string {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

/**
 * Every file that is different from the point where this branch left `base`: committed, staged, not staged, or new. Local
 * git only: `base` is as old as the last fetch.
 */
export function changedFiles(root: string, base: string): { files: string[]; since: string } {
  let since: string
  try {
    since = git(root, ['merge-base', base, 'HEAD']).trim()
  } catch {
    throw new Error(`git finds no common commit with "${base}". Give another one: --base <commit or branch>.`)
  }
  // A moved file counts at both places: what used the old one breaks as well.
  const diff = ['diff', '--name-only', '--no-renames', '-z']
  const files = [
    ...splitPaths(git(root, [...diff, since])),
    ...splitPaths(git(root, [...diff, '--cached', since])),
    ...splitPaths(git(root, ['ls-files', '--others', '--exclude-standard', '-z'])),
  ]
  return { files: [...new Set(files)].sort(), since }
}

export function readRepository(root: string): Repository {
  const read = (file: string) => {
    const absolute = path.join(root, file)
    return fs.existsSync(absolute) ? fs.readFileSync(absolute, 'utf8') : undefined
  }
  const listed = splitPaths(git(root, ['ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', ...CODE]))
  const present = [...new Set(listed)].filter((file) => !isTest(file) && fs.existsSync(path.join(root, file)))
  return {
    sources: new Map(present.map((file) => [file, readSource(file, isText(file) ? (read(file) ?? '') : '')])),
    read,
    flowFiles: (folder) => fs.readdirSync(path.join(root, '.maestro', folder)),
  }
}
