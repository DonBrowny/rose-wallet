// SMS patterns for the cross-source dry run (ticket #58): drafted from a backup with the
// app's discovery, decided by the user in a JSON file, then used with the app's triage.
// Node only and development only: never import this from app code.
import { TRANSACTION_TYPES, type TransactionType } from '@/db/schema'
import { draftPatterns } from '@/services/sms-parsing/draft-patterns'
import * as fs from 'fs'
import * as path from 'path'
import { triageSms, type TriagePattern } from '@/utils/pattern/triage-sms'
import { bankFromSender } from '@/utils/sms/bank-from-sender'
import type { SMSMessage } from 'rose-sms-reader'
import { EXIT, type CliIo } from './commands'
import { readSmsBackup } from './sms-backup'
import { selectSms } from './sms-rows'

export const PATTERN_DECISIONS = ['approve', 'reject', 'undecided'] as const
export type PatternDecision = (typeof PATTERN_DECISIONS)[number]

export interface PatternFileEntry {
  id: number
  /** approve: its messages become transactions; reject: they are ignored; undecided: not used. */
  decision: PatternDecision
  /** Why this decision was suggested; for the reader only. */
  suggestedBecause: string
  /** The direction most of its messages have. The app drafts every pattern as a debit for now. */
  type: TransactionType
  messages: number
  senders: string[]
  groupingPattern: string
  extractionPattern: string
  samples: string[]
}

export interface PatternFile {
  version: 1
  patterns: PatternFileEntry[]
}

export interface LoadedPatterns {
  active: TriagePattern[]
  rejected: TriagePattern[]
  undecided: number
}

const SAMPLES_IN_FILE = 3

/**
 * Draft patterns from messages with the app's own discovery: every transaction-like
 * message is a candidate (there are no patterns yet), grouped and given a template.
 * Each pattern comes with a suggested decision: approve when all its senders are banks,
 * reject when none are, undecided otherwise.
 */
export function draftPatternFile(messages: SMSMessage[]): PatternFile {
  const { candidates } = triageSms(messages, { activeCandidates: [], rejectedCandidates: [] })
  const drafts = draftPatterns(candidates)

  return {
    version: 1,
    patterns: drafts.map((draft, index): PatternFileEntry => {
      const senders = [...new Set(draft.transactions.map((t) => t.sender))].sort()
      const bankSenders = senders.filter((sender) => bankFromSender(sender)).length
      const credits = draft.transactions.filter((t) => t.type === 'credit').length
      const [decision, suggestedBecause]: [PatternDecision, string] =
        bankSenders === senders.length
          ? ['approve', 'every sender is a bank']
          : bankSenders === 0
            ? ['reject', 'no sender is a bank']
            : ['undecided', 'some senders are banks, some are not']

      return {
        id: index + 1,
        decision,
        suggestedBecause,
        type: credits * 2 > draft.transactions.length ? 'credit' : 'debit',
        messages: draft.occurrences,
        senders,
        groupingPattern: draft.groupingTemplate,
        extractionPattern: draft.template,
        samples: draft.transactions.slice(0, SAMPLES_IN_FILE).map((t) => t.body),
      }
    }),
  }
}

/** The approved and rejected patterns of a pattern file, as triage takes them. Throws on a malformed file. */
export function loadPatternFile(text: string): LoadedPatterns {
  const file = JSON.parse(text) as PatternFile
  if (file?.version !== 1 || !Array.isArray(file.patterns)) throw new Error('Not a pattern file (version 1)')

  const loaded: LoadedPatterns = { active: [], rejected: [], undecided: 0 }
  for (const entry of file.patterns) {
    if (!PATTERN_DECISIONS.includes(entry.decision)) {
      throw new Error(`Pattern ${entry.id}: decision must be one of ${PATTERN_DECISIONS.join(', ')}`)
    }
    if (!TRANSACTION_TYPES.includes(entry.type)) {
      throw new Error(`Pattern ${entry.id}: type must be one of ${TRANSACTION_TYPES.join(', ')}`)
    }
    const pattern: TriagePattern = {
      id: entry.id,
      name: `pattern-${entry.id}`,
      type: entry.type,
      groupingPattern: entry.groupingPattern,
      extractionPattern: entry.extractionPattern,
    }
    if (entry.decision === 'approve') loaded.active.push(pattern)
    else if (entry.decision === 'reject') loaded.rejected.push(pattern)
    else loaded.undecided += 1
  }
  return loaded
}

export interface DraftPatternsArgs {
  smsFile: string
  outFile: string
  from?: Date
}

/** Draft the pattern file from a backup. Prints counts only: the file holds the templates and samples. */
export function runDraftPatterns(args: DraftPatternsArgs, io: CliIo): number {
  if (fs.existsSync(args.outFile)) {
    io.out(`${args.outFile} exists: it may hold your decisions. Give another --out, or remove it first.`)
    return EXIT.failed
  }
  const { messages, counts } = selectSms(readSmsBackup(fs.readFileSync(args.smsFile, 'utf8')), { from: args.from })
  const file = draftPatternFile(messages)
  fs.writeFileSync(args.outFile, `${JSON.stringify(file, null, 2)}\n`)

  const by = (decision: PatternDecision) => file.patterns.filter((pattern) => pattern.decision === decision)
  const messagesOf = (list: PatternFileEntry[]) => list.reduce((total, pattern) => total + pattern.messages, 0)
  io.out(`SMS backup: ${path.basename(args.smsFile)}, ${counts.kept} messages from business senders`)
  io.out(`Drafted ${file.patterns.length} patterns covering ${messagesOf(file.patterns)} messages:`)
  for (const decision of PATTERN_DECISIONS) {
    const list = by(decision)
    io.out(`  suggested ${decision}: ${list.length} patterns, ${messagesOf(list)} messages`)
  }
  io.out(`Written to ${args.outFile}. Review each pattern's "decision" (and "type") before cross-source.`)
  return EXIT.ok
}
