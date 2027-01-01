import { DatabaseSync } from 'node:sqlite'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { buildDatabase } from '../build-db'
import { runCheck } from '../check-runner'
import { applyMigrations, readMigrations } from '../migrations'
import { messageFormats } from '../seeds/message-formats'
import { formatDeciders } from './format-deciders'

let dir: string

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'format-deciders-spec-'))
})

afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

describe('the format-deciders check (#282)', () => {
  it('fails at the schema before #282, and passes once the update has run its migration', () => {
    const file = path.join(dir, 'message-formats.db')
    buildDatabase(file, messageFormats, { now: new Date(2026, 11, 20, 12), at: '0013' })
    const db = new DatabaseSync(file)
    try {
      expect(runCheck(formatDeciders, db).passed).toBe(false)
      applyMigrations(
        db,
        readMigrations().filter(({ tag }) => tag >= '0014')
      )
      expect(runCheck(formatDeciders, db).passed).toBe(true)
    } finally {
      db.close()
    }
  })

  it('passes on the seed built at today’s schema', () => {
    const file = path.join(dir, 'message-formats-now.db')
    buildDatabase(file, messageFormats, { now: new Date(2026, 11, 20, 12) })
    const db = new DatabaseSync(file)
    try {
      expect(runCheck(formatDeciders, db).passed).toBe(true)
    } finally {
      db.close()
    }
  })
})
