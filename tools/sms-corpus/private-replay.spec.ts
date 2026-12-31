import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { LabelledMessage } from './labelled-message'
import { INBOX_FILE, INBOX_VARIABLE, LIMITS_FILE, replayPrivateInbox, ReplayError } from './private-replay'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/sms-messages-repository')
jest.mock('@/services/transaction-ingest/find-sure-spends')
jest.mock('@/services/sms-parsing/sms-sync-service', () => ({ SmsSyncService: {} }))

const ROOT = join(__dirname, '..', '..')

// The owner's own run. Skipped without the variable or its folder, as on CI.
const inbox = process.env.ROSE_LABELLED_INBOX
const replay = inbox && existsSync(inbox) ? it : it.skip
replay(`replays the labelled inbox in ${INBOX_VARIABLE}, counts only`, () => {
  const result = replayPrivateInbox(inbox, ROOT)
  if (result.status === 'ran') console.log(result.report)
})

/** Made up for this spec, in the banks' wording. Each holds words found nowhere in the counts' labels. */
const MADE_UP: LabelledMessage[] = [
  {
    id: 'zq-out-1',
    bank: 'quokkabank',
    body: 'Rs.432.10 spent on Quokka Bank Card XX4821 at ZORBLAX NOODLE HUT on 12-03-26. Avl Lmt Rs 9,000.00',
    class: 'out',
    amount: 432.1,
    merchant: 'ZORBLAX NOODLE HUT',
    reference: null,
    account: 'XX4821',
  },
  {
    id: 'zq-out-2',
    bank: 'quokkabank',
    body: 'Sent Rs.75.00 From Quokka Bank A/C *4821 To MIRTHWOOD TEA STALL On 14/03/26 Ref 412345098761',
    class: 'out',
    amount: 75,
    merchant: 'MIRTHWOOD TEA STALL',
    reference: '412345098761',
    account: '4821',
  },
  {
    id: 'zq-in-1',
    bank: 'quokkabank',
    body: 'Rs.1,500.00 credited to Quokka Bank A/c XX4821 on 15-03-26 from VPA brindlefox@okquokka (UPI 412345098762)',
    class: 'in',
    amount: 1500,
    merchant: 'brindlefox@okquokka',
    reference: '412345098762',
    account: 'XX4821',
  },
  {
    id: 'zq-none-1',
    bank: 'quokkabank',
    body: '583920 is your OTP for Quokka Bank NetBanking. Never share it with anyone.',
    class: 'none',
  },
]

/** Every piece of a made-up message that the output must not hold. */
function secrets(messages: readonly LabelledMessage[]): string[] {
  return messages
    .flatMap((message) => [
      message.id,
      message.bank ?? '',
      ...(message.body.match(/\S{5,}/g) ?? []),
      message.merchant ?? '',
      message.reference ?? '',
    ])
    .filter((each) => each.length >= 4 && !/^(?:Quokka|credited|spent|share|anyone)$/i.test(each))
}

function expectNoText(output: string) {
  for (const secret of secrets(MADE_UP)) expect(output).not.toContain(secret)
}

describe('the private replay', () => {
  let folders: string[] = []
  function inboxFolder(rows: unknown, limits?: unknown): string {
    const folder = mkdtempSync(join(tmpdir(), 'rose-labelled-inbox-'))
    folders.push(folder)
    writeFileSync(join(folder, INBOX_FILE), JSON.stringify(rows))
    if (limits !== undefined) writeFileSync(join(folder, LIMITS_FILE), JSON.stringify(limits))
    return folder
  }
  function failure(run: () => unknown): string {
    try {
      run()
    } catch (error) {
      expect(error).toBeInstanceOf(ReplayError)
      return `${(error as Error).message}\n${(error as Error).stack ?? ''}`
    }
    throw new Error('It did not fail')
  }
  afterEach(() => {
    for (const folder of folders) rmSync(folder, { recursive: true, force: true })
    folders = []
  })

  it('is named by ROSE_LABELLED_INBOX', () => {
    expect(INBOX_VARIABLE).toBe('ROSE_LABELLED_INBOX')
  })

  it('is skipped without the variable', () => {
    expect(replayPrivateInbox(undefined, ROOT)).toEqual({ status: 'skipped', why: `${INBOX_VARIABLE} is not set` })
    expect(replayPrivateInbox('', ROOT).status).toBe('skipped')
  })

  it('is skipped without its folder', () => {
    const gone = join(tmpdir(), 'rose-labelled-inbox-that-is-not-there')
    expect(replayPrivateInbox(gone, ROOT).status).toBe('skipped')
  })

  it('runs on a made-up folder in the system’s temporary folder, and gives counts only', () => {
    const result = replayPrivateInbox(inboxFolder(MADE_UP), ROOT)
    expect(result.status).toBe('ran')
    const { report } = result as { report: string }
    expect(report).toContain('4 labelled messages')
    expect(report).toContain('| Finished payments shown as a spend | 2 of 2 | higher |')
    expect(report).toContain('| Money in shown as a spend | 0 of 1 | lower |')
    expectNoText(report)
  })

  it('refuses a folder inside the repository, before it reads anything', () => {
    expect(failure(() => replayPrivateInbox(join(ROOT, 'tools/sms-corpus'), ROOT))).toMatch(/inside the repository/)
    expect(failure(() => replayPrivateInbox(ROOT, ROOT))).toMatch(/inside the repository/)
  })

  it('refuses one inside a repository that it reaches by a link', () => {
    const repository = mkdtempSync(join(tmpdir(), 'rose-repository-'))
    folders.push(repository)
    mkdirSync(join(repository, 'inbox'))
    const outside = mkdtempSync(join(tmpdir(), 'rose-link-'))
    folders.push(outside)
    symlinkSync(join(repository, 'inbox'), join(outside, 'inbox'))
    expect(failure(() => replayPrivateInbox(join(outside, 'inbox'), repository))).toMatch(/inside the repository/)
  })

  // macOS and Windows ignore case: a path typed in another case is the same folder.
  const ignoresCase = existsSync(ROOT.toUpperCase()) && existsSync(ROOT.toLowerCase())
  ;(ignoresCase ? it : it.skip)('refuses the repository typed in another case', () => {
    expect(failure(() => replayPrivateInbox(ROOT.toLowerCase(), ROOT))).toMatch(/inside the repository/)
    expect(failure(() => replayPrivateInbox(join(ROOT.toUpperCase(), 'tools'), ROOT))).toMatch(/inside the repository/)
  })

  it('refuses a folder whose messages.json is a link into the repository', () => {
    const repository = mkdtempSync(join(tmpdir(), 'rose-repository-'))
    folders.push(repository)
    writeFileSync(join(repository, INBOX_FILE), JSON.stringify(MADE_UP))
    const outside = mkdtempSync(join(tmpdir(), 'rose-link-'))
    folders.push(outside)
    symlinkSync(join(repository, INBOX_FILE), join(outside, INBOX_FILE))
    expect(failure(() => replayPrivateInbox(outside, repository))).toMatch(/inside the repository/)
  })

  it('refuses a folder whose limits.json is a link into the repository', () => {
    const repository = mkdtempSync(join(tmpdir(), 'rose-repository-'))
    folders.push(repository)
    writeFileSync(join(repository, LIMITS_FILE), '{}')
    const outside = inboxFolder(MADE_UP)
    symlinkSync(join(repository, LIMITS_FILE), join(outside, LIMITS_FILE))
    expect(failure(() => replayPrivateInbox(outside, repository))).toMatch(/inside the repository/)
  })

  it('refuses a folder in another checkout: one with .git in itself or above it', () => {
    const clone = mkdtempSync(join(tmpdir(), 'rose-clone-'))
    folders.push(clone)
    mkdirSync(join(clone, '.git'))
    mkdirSync(join(clone, 'inbox'))
    writeFileSync(join(clone, 'inbox', INBOX_FILE), JSON.stringify(MADE_UP))
    const repository = mkdtempSync(join(tmpdir(), 'rose-repository-'))
    folders.push(repository)
    expect(failure(() => replayPrivateInbox(join(clone, 'inbox'), repository))).toMatch(/git checkout/)
    expect(failure(() => replayPrivateInbox(clone, repository))).toMatch(/git checkout/)
  })

  it('says no text of a message when a count is worse than its limit', () => {
    const output = failure(() => replayPrivateInbox(inboxFolder(MADE_UP, { paymentsShown: 3, inShown: 0 }), ROOT))
    expect(output).toContain('paymentsShown: 2 of 2, limit at least 3')
    expectNoText(output)
  })

  it('says no text of a message when its file is wrong', () => {
    const broken = MADE_UP.map((message, at) => (at === 1 ? { ...message, class: 'spent at ZORBLAX' } : message))
    const output = failure(() => replayPrivateInbox(inboxFolder(broken), ROOT))
    expect(output).toContain('1 of 4 rows')
    expectNoText(output)
    expect(output).not.toContain('ZORBLAX')
  })

  it('says no text of a message when its ids repeat or its limits are wrong', () => {
    const twice = [...MADE_UP, MADE_UP[0]]
    expectNoText(failure(() => replayPrivateInbox(inboxFolder(twice), ROOT)))
    expectNoText(failure(() => replayPrivateInbox(inboxFolder(MADE_UP, { 'zq-out-1': 1 }), ROOT)))
  })
})
