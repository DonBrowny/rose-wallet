// Seed data for device tests. Development only; never bundled into the app. See "Seed data" in CLAUDE.md.
//
//   pnpm device:data load <seed> [--at <tag>] [-s <serial>] [--port <metroPort>]
//   pnpm device:data check <check> [-s <serial>]
//   pnpm device:data seeds
//
// `load` needs the debug build on the device and Metro running at --port (default 8081).
import { DatabaseSync } from 'node:sqlite'
import * as fs from 'fs'
import * as path from 'path'
import { parseArgs } from 'util'
import { parsePort } from '../gallery/gallery-cli'
import { runCheck } from './check-runner'
import { CHECKS, findCheck } from './checks'
import { copyDatabaseOut, copyFilesOut, deviceClock, loadSeed, readDumps, resolveSerial } from './device'
import { readJournal } from './migrations'
import { findSeed, SEEDS } from './seeds'

const USAGE = `Usage:
  pnpm device:data load <seed> [--at <tag>]   Put a seed into the app on the device, start the app on Metro, and
                                              wait until it has migrated and saved the seed's settings.
  pnpm device:data check <check>              Copy the app's database out and run a named check: PASS/FAIL lines.
  pnpm device:data seeds                      List the seeds, the checks and the migration tags.

Options:
  --at <tag>              load only: build the database up to this migration (0006 or 0006_stiff_rafael_vega);
                          the app runs the later ones at start. Default: the seed's own, else all.
  -s, --serial <serial>   The device. Default: ANDROID_SERIAL, else the only device online.
  --port <port>           The Metro port the dev build runs on. Default 8081.`

function listSeeds(): number {
  console.log('Seeds:')
  for (const seed of SEEDS) console.log(`  ${seed.name.padEnd(18)} ${seed.description}`)
  console.log('\nChecks:')
  for (const check of CHECKS) console.log(`  ${check.name.padEnd(18)} ${check.description} First: ${check.setup}.`)
  console.log('\nMigration tags (--at):')
  for (const entry of readJournal()) console.log(`  ${entry.tag}`)
  return 0
}

async function load(name: string | undefined, at: string | undefined, serial: string, port: number) {
  if (!name) {
    console.error(USAGE)
    return 2
  }
  await loadSeed(findSeed(name), { serial, port, at })
  return 0
}

function check(name: string | undefined, serial: string): number {
  if (!name) {
    console.error(USAGE)
    return 2
  }
  const found = findCheck(name)
  // Dates in the app's files are in the device's time zone: deviceClock sets TZ to it.
  deviceClock(serial)
  const file = copyDatabaseOut(serial)
  const files = found.files ? copyFilesOut(serial, ...found.files) : {}
  const dumps = found.dumps ? readDumps(serial, found.dumps) : {}
  const db = new DatabaseSync(file)
  try {
    const { lines, passed } = runCheck(found, db, files, dumps)
    for (const line of lines) console.log(line)
    return passed ? 0 : 1
  } finally {
    db.close()
    fs.rmSync(path.dirname(file), { recursive: true, force: true })
  }
}

async function main(argv: string[]): Promise<number> {
  let parsed
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        serial: { type: 'string', short: 's' },
        port: { type: 'string' },
        at: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
    })
  } catch (error) {
    console.error(`${(error as Error).message}\n\n${USAGE}`)
    return 2
  }

  const { positionals, values } = parsed
  const [command, name] = positionals
  if (values.help || !command) {
    console.log(USAGE)
    return values.help ? 0 : 2
  }

  switch (command) {
    case 'seeds':
      return listSeeds()
    case 'load':
      return load(name, values.at, resolveSerial(values.serial), parsePort(values.port))
    case 'check':
      return check(name, resolveSerial(values.serial))
    default:
      console.error(`Unknown command "${command}".\n\n${USAGE}`)
      return 2
  }
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code
  },
  (error: Error) => {
    console.error(error.message)
    process.exitCode = 1
  }
)
