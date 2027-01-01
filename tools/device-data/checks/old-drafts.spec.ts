import * as fs from 'fs'
import { DatabaseSync } from 'node:sqlite'
import * as os from 'os'
import * as path from 'path'
import { buildDatabase } from '../build-db'
import { runCheck } from '../check-runner'
import { OLD_DRAFT_TEMPLATES, oldDrafts } from '../seeds/old-drafts'
import { oldDraftsCheck } from './old-drafts'

let dir: string
let db: DatabaseSync

const setTemplate = (id: number, template: string) =>
  db.prepare('UPDATE patterns SET extraction_pattern = ? WHERE id = ?').run(template, id)

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'old-drafts-spec-'))
  const file = path.join(dir, 'old-drafts.db')
  buildDatabase(file, oldDrafts, { now: new Date(2026, 11, 20, 12) })
  db = new DatabaseSync(file)
})

afterEach(() => {
  db.close()
  fs.rmSync(dir, { recursive: true, force: true })
})

describe('the old-drafts seed and its check', () => {
  it('stores three formats with a shop’s name as text, as before #277, so the check fails', () => {
    for (const template of Object.values(OLD_DRAFT_TEMPLATES)) expect(template).not.toContain('<MERCHANT>')
    expect(runCheck(oldDraftsCheck, db).passed).toBe(false)
  })

  it('passes once the draft has a place for the merchant, and the others are as they were', () => {
    setTemplate(1, OLD_DRAFT_TEMPLATES.draft.replace('DEMO CAFE', '<MERCHANT>'))
    expect(runCheck(oldDraftsCheck, db).passed).toBe(true)
  })

  it('fails when the format in use or the ignored one changed', () => {
    setTemplate(1, OLD_DRAFT_TEMPLATES.draft.replace('DEMO CAFE', '<MERCHANT>'))
    setTemplate(2, OLD_DRAFT_TEMPLATES.inUse.replace('DEMO CAFE', '<MERCHANT>'))
    expect(runCheck(oldDraftsCheck, db).passed).toBe(false)
  })
})
