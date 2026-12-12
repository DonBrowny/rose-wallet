// Local statement-import tool (ticket #57): runs the app's statement import core against a
// local SQLite file, with no app build. Development only; never bundled into the app.
//
//   pnpm statement import <file> [--db <path>] [--password-file <path>] [--dry-run]
//                                [--separate <row,row,...>] [--template <id>]
//   pnpm statement imports | undo <importId> | merchants
//   pnpm statement merchant <id> [--category <name>] [--merge-into <id>]
//
// The database defaults to ./statement-import.db (git-ignored). Real statements,
// passwords and the database must never be committed.
import { openPersistentSqliteDb } from '@/test-utils/local-sqlite-db'
import * as fs from 'fs'
import * as path from 'path'
import { parseArgs } from 'util'
import { EXIT, runImport, runImports, runMerchant, runMerchants, runUndo, type CliIo } from './commands'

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
  const { client, db } = await openPersistentSqliteDb(values.db ? userPath(values.db) : path.resolve(DEFAULT_DB))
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
            password: values['password-file']
              ? fs.readFileSync(userPath(values['password-file']), 'utf8').trim()
              : values.password,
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
      default:
        return usage(`unknown command "${command}"`)
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    return EXIT.failed
  } finally {
    client.close()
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
