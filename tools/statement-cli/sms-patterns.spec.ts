import type { SMSMessage } from 'rose-sms-reader'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import type { CliIo } from './commands'
import { draftPatternFile, loadPatternFile, runDraftPatterns, type PatternFile } from './sms-patterns'

// Synthetic messages in the shapes banks and shops send; names, refs and accounts are made up
let nextId = 1
function sms(address: string, body: string): SMSMessage {
  return { id: String(nextId++), address, body, date: Date.UTC(2026, 2, 2), read: true, type: 1 }
}

const bankDebit = (amount: number, payee: string) =>
  sms(
    'JD-SBIUPI-S',
    `Dear UPI user A/C X4321 debited by ${amount}.0 on date 02Mar26 trf to ${payee} Refno 412345678901. -SBI`
  )
const bankCredit = (amount: number) =>
  sms(
    'JD-SBIUPI-S',
    `Dear SBI User, your A/c X4321-credited by Rs.${amount} on 02Mar26 transfer from EXAMPLE PERSON -SBI`
  )
const shop = (amount: number) =>
  sms('AD-SHOPCO-S', `Thank you for shopping! Rs.${amount} paid for your order at Example Shop.`)

describe('draftPatternFile', () => {
  it('drafts one pattern per message shape, largest first, with suggested decisions', () => {
    const file = draftPatternFile([
      bankDebit(120, 'SUNRISE DAIRY'),
      bankDebit(45, 'CITY BOOKS'),
      bankDebit(300, 'GREEN GROCERS'),
      shop(99),
      shop(250),
      bankCredit(500),
      sms('AD-SHOPCO-S', 'Your OTP is 123456'),
    ])

    expect(
      file.patterns.map(({ id, decision, type, messages, senders }) => ({ id, decision, type, messages, senders }))
    ).toEqual([
      { id: 1, decision: 'approve', type: 'debit', messages: 3, senders: ['JD-SBIUPI-S'] },
      { id: 2, decision: 'reject', type: 'debit', messages: 2, senders: ['AD-SHOPCO-S'] },
      { id: 3, decision: 'approve', type: 'credit', messages: 1, senders: ['JD-SBIUPI-S'] },
    ])
    expect(file.patterns[0].extractionPattern).toContain('<AMT>')
    expect(file.patterns[0].samples).toHaveLength(3)
  })

  it('leaves a pattern with bank and other senders undecided', () => {
    const mixed = [bankDebit(120, 'SUNRISE DAIRY'), { ...bankDebit(45, 'CITY BOOKS'), address: 'AD-EXMPWL-S' }]
    expect(draftPatternFile(mixed).patterns[0]).toMatchObject({
      decision: 'undecided',
      senders: ['AD-EXMPWL-S', 'JD-SBIUPI-S'],
    })
  })
})

describe('loadPatternFile', () => {
  const file: PatternFile = draftPatternFile([bankDebit(120, 'SUNRISE DAIRY'), shop(99), bankCredit(500)])

  it('splits patterns by decision', () => {
    const edited = {
      ...file,
      patterns: file.patterns.map((p, i) => ({ ...p, decision: (['approve', 'reject', 'undecided'] as const)[i] })),
    }
    const loaded = loadPatternFile(JSON.stringify(edited))

    expect(loaded.active.map((p) => p.id)).toEqual([1])
    expect(loaded.rejected.map((p) => p.id)).toEqual([2])
    expect(loaded.undecided).toBe(1)
    expect(loaded.active[0]).toMatchObject({
      type: file.patterns[0].type,
      extractionPattern: file.patterns[0].extractionPattern,
    })
  })

  it('rejects an unknown decision or type, and a file that is not a pattern file', () => {
    const bad = (change: object) => JSON.stringify({ ...file, patterns: [{ ...file.patterns[0], ...change }] })
    expect(() => loadPatternFile(bad({ decision: 'yes' }))).toThrow(
      'decision must be one of approve, reject, undecided'
    )
    expect(() => loadPatternFile(bad({ type: 'income' }))).toThrow('type must be one of debit, credit')
    expect(() => loadPatternFile('{"patterns": []}')).toThrow('Not a pattern file')
  })
})

describe('patterns command', () => {
  it('never overwrites an existing pattern file', () => {
    const out = path.join(os.tmpdir(), `patterns-${process.pid}-${Math.random().toString(36).slice(2)}.json`)
    fs.writeFileSync(out, '{"decisions": "mine"}')
    const lines: string[] = []
    const io: CliIo = { out: (line = '') => lines.push(line) }

    expect(runDraftPatterns({ smsFile: '/does/not/matter.xml', outFile: out }, io)).toBe(1)
    expect(lines.join('\n')).toContain('exists')
    expect(fs.readFileSync(out, 'utf8')).toBe('{"decisions": "mine"}')
    fs.rmSync(out)
  })
})
