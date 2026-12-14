// Local statement-import tool (ticket #57): runs the app's statement import core against a
// local SQLite file, with no app build. Development only; never bundled into the app.
//
//   pnpm statement import <file> [--db <path>] [--password-file <path>] [--dry-run]
//                                [--separate <row,row,...>] [--template <id>]
//   pnpm statement imports | undo <importId> | merchants
//   pnpm statement merchant <id> [--category <name>] [--merge-into <id>]
//   pnpm statement patterns <sms-backup.xml> --out <patterns.json> [--from <yyyy-mm-dd>]
//   pnpm statement cross-source <sms-backup.xml> <statement>... --patterns <patterns.json>
//                               [--window <days>] [--detail <file>]
//
// The database defaults to ./statement-import.db (git-ignored). Real statements,
// passwords and the database must never be committed.
import { openPersistentSqliteDb, removeDbFile, tempDbPath } from '@/test-utils/local-sqlite-db'
import * as fs from 'fs'
import * as path from 'path'
import { parseArgs } from 'util'
import { EXIT, runImport, runImports, runMerchant, runMerchants, runUndo, type CliIo } from './commands'
import { runCrossSource } from './cross-source'
import { runDraftPatterns } from './sms-patterns'

const DEFAULT_DB = 'statement-import.db'

// pnpm runs scripts from the repository root; paths the user types are relative to where they typed them
function userPath(value: string): string {
  return path.resolve(process.env.INIT_CWD ?? process.cwd(), value)
}

const USAGE = `Usage: pnpm statement <command>

  import <file>         Read a statement (.xls, .xlsx, .csv), detect its template and import it.
    --dry-run           Show what would happen; write nothing.
    --password-file <p> Read the password of a protected file from a file. Without it, a
                        terminal asks. (--password <pwd> works too, but ends up in shell history.)
    --separate <rows>   Sheet rows of [review] matches that are different transactions: inserted, not linked.
    --template <id>     Use this template instead of detecting one.
  imports               List imports.
  undo <importId>       Remove an import's rows and the import.
  merchants             List merchants without a category, with row count and total.
  merchant <id>         --category <name> sets its category (and its uncategorized rows');
                        --merge-into <id> folds it into another merchant.
  patterns <sms.xml>     Draft SMS patterns from an "SMS Backup & Restore" export with the app's
                        discovery, each with a suggested decision.
    --out <file>        The pattern file to write (JSON). Set each "decision" to approve, reject
                        or undecided, as you would review the patterns in the app.
    --from <date>       Only messages received on or after this date (yyyy-mm-dd).
  cross-source <sms.xml> <statement>...
                        Read the export with the approved patterns, write it and statements for the
                        same period into one ledger and report how the two sources line up (counts
                        only). Uses a throwaway database unless --db is given.
    --patterns <file>   The pattern file, with your decisions.
    --window <days>     Days apart two rows without a shared reference may be. Default 1.
    --detail <file>     Also write the rows behind the counts (message text, amounts) to this
                        file, for review by hand. Never share it.

  --db <path>           SQLite file to use. Default: ./${DEFAULT_DB}`

async function main(argv: string[]): Promise<number> {
  let parsed
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        db: { type: 'string' },
        password: { type: 'string' },
        'password-file': { type: 'string' },
        'dry-run': { type: 'boolean' },
        separate: { type: 'string' },
        template: { type: 'string' },
        category: { type: 'string' },
        'merge-into': { type: 'string' },
        window: { type: 'string' },
        patterns: { type: 'string' },
        out: { type: 'string' },
        from: { type: 'string' },
        detail: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
    })
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    console.error(USAGE)
    return EXIT.usage
  }

  const { values, positionals } = parsed
  const [command, target] = positionals
  if (values.help || !command) {
    console.log(USAGE)
    return values.help ? EXIT.ok : EXIT.usage
  }

  const io: CliIo = {
    out: (line = '') => console.log(line),
    askPassword: process.stdin.isTTY ? askPassword : undefined,
  }
  const throwaway = !values.db && command === 'cross-source'
  const dbFile = values.db ? userPath(values.db) : throwaway ? tempDbPath() : path.resolve(DEFAULT_DB)
  const { client, db } = await openPersistentSqliteDb(dbFile)
  const password = values['password-file']
    ? fs.readFileSync(userPath(values['password-file']), 'utf8').trim()
    : values.password
  try {
    switch (command) {
      case 'import': {
        if (!target) return usage('import needs a file')
        const separate = values.separate ? parseIdList(values.separate) : []
        if (!separate) return usage('--separate takes row numbers: --separate 12,40')
        return await runImport(
          db,
          {
            file: userPath(target),
            password,
            dryRun: values['dry-run'],
            separate,
            templateId: values.template,
          },
          io
        )
      }
      case 'imports':
        return await runImports(db, io)
      case 'undo': {
        const importId = parseId(target)
        if (importId === null) return usage('undo needs an import id')
        return await runUndo(db, importId, io)
      }
      case 'merchants':
        return await runMerchants(db, io)
      case 'merchant': {
        const merchantId = parseId(target)
        const mergeInto = values['merge-into'] === undefined ? undefined : parseId(values['merge-into'])
        if (merchantId === null || mergeInto === null)
          return usage('merchant ids are numbers: merchant 12 --merge-into 7')
        return await runMerchant(db, { merchantId, category: values.category, mergeInto }, io)
      }
      case 'patterns': {
        if (!target || !values.out) return usage('patterns needs an SMS backup and --out <patterns.json>')
        const from = values.from === undefined ? undefined : new Date(`${values.from}T00:00:00`)
        if (from && Number.isNaN(from.getTime())) return usage('--from takes a date: --from 2025-04-01')
        return runDraftPatterns({ smsFile: userPath(target), outFile: userPath(values.out), from }, io)
      }
      case 'cross-source': {
        const statements = positionals.slice(2)
        if (!target || statements.length === 0)
          return usage('cross-source needs an SMS backup and at least one statement')
        if (!values.patterns)
          return usage('cross-source needs --patterns <patterns.json> (from: pnpm statement patterns)')
        const windowDays = values.window === undefined ? undefined : Number(values.window)
        if (windowDays !== undefined && !(Number.isInteger(windowDays) && windowDays >= 0)) {
          return usage('--window takes a whole number of days: --window 2')
        }
        return await runCrossSource(
          db,
          {
            smsFile: userPath(target),
            patternsFile: userPath(values.patterns),
            statements: statements.map(userPath),
            password,
            windowDays,
            detailFile: values.detail ? userPath(values.detail) : undefined,
          },
          io
        )
      }
      default:
        return usage(`unknown command "${command}"`)
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    return EXIT.failed
  } finally {
    client.close()
    if (throwaway) removeDbFile(dbFile)
  }
}

function usage(problem: string): number {
  console.error(problem)
  console.error(USAGE)
  return EXIT.usage
}

function parseId(value: string | undefined): number | null {
  const id = Number(value?.replace(/^#/, ''))
  return Number.isInteger(id) && id > 0 ? id : null
}

function parseIdList(value: string): number[] | null {
  const ids = value.split(',').map((part) => parseId(part.trim()))
  return ids.every((id): id is number => id !== null) ? ids : null
}

/** Reads a password from the terminal without echoing it. */
function askPassword(): Promise<string | undefined> {
  return new Promise((resolve) => {
    const stdin = process.stdin
    process.stdout.write('Password: ')
    stdin.setRawMode(true)
    stdin.resume()
    stdin.setEncoding('utf8')
    let password = ''
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === '\r' || char === '\n' || char === '\u0004') {
          finish(password)
          return
        }
        if (char === '\u0003') {
          finish(undefined)
          return
        }
        if (char === '\u007f' || char === '\b') password = password.slice(0, -1)
        else password += char
      }
    }
    const finish = (value: string | undefined) => {
      stdin.removeListener('data', onData)
      stdin.setRawMode(false)
      stdin.pause()
      process.stdout.write('\n')
      resolve(value)
    }
    stdin.on('data', onData)
  })
}

main(process.argv.slice(2)).then((code) => {
  process.exitCode = code
})
