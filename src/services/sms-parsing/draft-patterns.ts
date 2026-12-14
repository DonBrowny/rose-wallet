import { PATTERN_STATUS, TRANSACTION_TYPE } from '@/db/schema'
import type { ReviewTxn } from '@/types/sms-parsing'
import type { DistinctPattern } from '@/types/sms/transaction'
import { groupByTemplate } from '@/utils/pattern/group-by-template'
import { mergeSimilarGroups } from '@/utils/pattern/merge-similar-groups'
import { reconcileGroupSamples } from '@/utils/pattern/reconcile-group-samples'
import type { CandidateSms } from '@/utils/pattern/triage-sms'
import { SMSDataExtractor } from './sms-data-extractor-service'

interface CandidateSample {
  candidate: CandidateSms
  transaction: ReviewTxn
}

/**
 * Turn unmatched transaction-candidates into needs-review pattern drafts, largest group
 * first. The rule-based extractor bootstraps amount/merchant per message, then each
 * group's guesses are reconciled against the consensus template so review shows
 * consistent pre-fills instead of one-off misreads. Candidates without an amount are
 * skipped. Pure: the app's discovery and the local tools share it.
 */
export function draftPatterns(candidates: readonly CandidateSms[]): DistinctPattern[] {
  const samples: CandidateSample[] = []
  for (const candidate of candidates) {
    const intent = candidate.type === TRANSACTION_TYPE.Credit ? 'income' : 'expense'
    const fields = SMSDataExtractor.extract(candidate.sms.body, intent)
    const amount = fields.amount?.value
    if (!amount || amount <= 0) continue

    samples.push({
      candidate,
      transaction: {
        smsId: Number(candidate.sms.id),
        amount,
        type: candidate.type,
        merchantRaw: fields.merchant ?? '',
        date: candidate.sms.date,
        sender: candidate.sms.address,
        body: candidate.sms.body,
        bank: fields.bank?.name,
      },
    })
  }

  const groups = mergeSimilarGroups(groupByTemplate(samples, (s) => s.candidate.normalized)).sort(
    (a, b) => b.items.length - a.items.length
  )

  return groups.map((group, index) => {
    const { template, samples: transactions } = reconcileGroupSamples(group.items.map((s) => s.transaction))

    return {
      id: String(index + 1),
      template,
      groupingTemplate: group.groupingPattern,
      occurrences: group.items.length,
      transactions,
      patternType: TRANSACTION_TYPE.Debit, // v1: only debit
      status: PATTERN_STATUS.NeedsReview,
    }
  })
}
