import { incrementPatternUsageByName, updatePatternTemplateByName } from '@/services/database/patterns-repository'
import { getUnmatchedSms } from '@/services/database/sms-messages-repository'
import type { ReviewTxn } from '@/types/sms-parsing'
import { setPatternSamplesByName } from '@/utils/mmkv/pattern-samples'
import type { ApprovalProblem } from '@/types/format-approval'
import {
  candidateTemplates,
  mostRight,
  type BuiltTemplate,
  type LabeledSample,
} from '@/utils/pattern/build-template-from-labels'
import { extractWithTemplate } from '@/utils/pattern/extract-with-template'
import { FormatApprovalError } from './format-approval-error'

/** A template must reproduce at least this fraction of its own reviewed samples. */
const MIN_ACCURACY = 0.5

export interface ApprovalResult {
  warnings: string[]
  accuracy: number
  /** Queued messages the newly approved pattern can now read. */
  backlogMatches: number
  /** The examples the template doesn't read, from 0: Rose still asks about messages like them. */
  unread: number[]
}

const readsNoneWrong = (candidate: BuiltTemplate) => candidate.readings.every(({ kind }) => kind !== 'wrong')

/**
 * The template to approve: one that reads no tagged example wrong and at least half of them right, the one that reads
 * the most right, and among equals the earliest example's. Null when there is none.
 */
function approvable(candidates: readonly BuiltTemplate[]): BuiltTemplate | null {
  return mostRight(candidates.filter((each) => readsNoneWrong(each) && each.accuracy >= MIN_ACCURACY))
}

/**
 * Why no template can be approved, as the template that reads the most right has it (the earliest example's among
 * equals): the first example it reads wrong, or else the examples it doesn't read.
 */
function problemOf(best: BuiltTemplate): ApprovalProblem {
  const wrong = best.readings.findIndex(({ kind }) => kind === 'wrong')
  const reading = best.readings[wrong]
  if (reading?.kind === 'wrong') {
    return reading.field === 'amount'
      ? { kind: 'wrong', field: 'amount', example: wrong, tagged: reading.tagged, read: reading.read }
      : { kind: 'wrong', field: 'merchant', example: wrong, tagged: reading.tagged, read: reading.read }
  }
  const unread = best.readings.flatMap(({ kind }, at) => (kind === 'unread' ? [at] : []))
  return { kind: 'unread', examples: unread }
}

/**
 * Finalize a reviewed pattern: build the extraction template from the user's
 * corrected samples, verify it reads them, and save it with the samples.
 * Refuses (a FormatApprovalError, with nothing written) when every candidate
 * reads a tagged example wrong or reads fewer than half of them right.
 * After saving, sweeps the residual queue so the approval retroactively pays off.
 */
export class PatternApprovalService {
  static async approve(name: string, samples: ReviewTxn[]): Promise<ApprovalResult> {
    if (!name) throw new Error('Pattern name is required')
    if (samples.length === 0) throw new Error('At least one reviewed sample is required')

    const labeled: LabeledSample[] = samples.map((t) => ({
      body: t.body,
      amount: t.amount,
      merchant: t.merchantRaw || undefined,
    }))
    const candidates = candidateTemplates(labeled)
    const built = approvable(candidates)
    if (!built) {
      const best = mostRight(candidates)
      if (!best) throw new Error('Could not build a template that reproduces the reviewed samples')
      throw new FormatApprovalError(problemOf(best))
    }

    await updatePatternTemplateByName(name, built.template)
    setPatternSamplesByName(name, samples)

    // Backlog sweep: count queued messages the new template reads. They stay
    // 'unmatched' — the next sync surfaces them as ready-to-confirm expenses;
    // they leave the queue when the user saves them.
    const queue = await getUnmatchedSms()
    const backlogMatches = queue.filter((row) => extractWithTemplate(built.template, row.body)?.amount).length
    await incrementPatternUsageByName(name, backlogMatches)

    const unread = built.readings.flatMap(({ kind }, at) => (kind === 'unread' ? [at] : []))
    return { warnings: built.warnings, accuracy: built.accuracy, backlogMatches, unread }
  }
}
