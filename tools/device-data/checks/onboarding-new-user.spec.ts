import * as schema from '@/db/schema'
import { saveOnboardingCategories } from '@/services/database/categories-repository'
import { getDrizzleDb } from '@/services/database/db'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import * as fs from 'fs'
import { DatabaseSync } from 'node:sqlite'
import * as os from 'os'
import * as path from 'path'
import { buildDatabase } from '../build-db'
import { runCheck } from '../check-runner'
import { expoSqliteOn } from '../node-expo-sqlite'
import { freshInstall } from '../seeds/fresh-install'
import { ONBOARDING_ADDED, ONBOARDING_STRIP, ONBOARDING_TEN, onboardingNewUser } from './onboarding-new-user'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))

describe('onboarding-new-user', () => {
  let dir: string
  let db: DatabaseSync

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'onboarding-check-spec-'))
    const file = path.join(dir, 'app.db')
    buildDatabase(file, freshInstall, { now: new Date(2026, 11, 22, 12) })
    db = new DatabaseSync(file)
    jest.mocked(getDrizzleDb).mockReturnValue(drizzle(expoSqliteOn(db) as never, { schema }) as never)
  })

  afterEach(() => {
    db.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })

  it('passes once the app has saved what the flow chose', async () => {
    await saveOnboardingCategories(
      [...ONBOARDING_TEN.map((category) => category.name), ONBOARDING_ADDED.name],
      ONBOARDING_STRIP
    )

    const { lines, passed } = runCheck(onboardingNewUser, db, {})

    expect(lines.filter((line) => !line.startsWith('PASS'))).toEqual([])
    expect(passed).toBe(true)
  })

  it('fails on the fresh install, before onboarding', () => {
    expect(runCheck(onboardingNewUser, db, {}).passed).toBe(false)
  })

  it('fails when other categories are on the strip', async () => {
    await saveOnboardingCategories(
      ONBOARDING_TEN.map((category) => category.name),
      ['Bills']
    )

    expect(runCheck(onboardingNewUser, db, {}).lines).toContain(
      'FAIL onboarding-new-user: the four chosen on the Home strip'
    )
  })
})
