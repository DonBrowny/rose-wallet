import { TRANSACTION_TYPE, type TransactionType } from '@/db/schema'
import { bigrams } from '@/utils/pattern/bigrams'
import { diceSimilarity } from '@/utils/pattern/dice-similarity'
import { groupByTemplate } from '@/utils/pattern/group-by-template'
import { isTransactionCandidate } from '@/utils/pattern/is-transaction-candidate'
import { GROUPING_MATCH_THRESHOLD } from '@/utils/pattern/match-pattern'
import { mergeSimilarGroups } from '@/utils/pattern/merge-similar-groups'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import type { CandidateSms } from '@/utils/pattern/triage-sms'
import { draftPatterns } from './draft-patterns'

// Synthetic messages only: one bank's wording of money out and of money in, alike but for one word.
const debited = (amount: string, ref: string) =>
  `Your A/c XX1234 is debited with Rs.${amount} on 12-08-26 by UPI Ref ${ref}. Avl Bal Rs.10,000.00 -DEMO BANK`
const credited = (amount: string, ref: string) =>
  `Your A/c XX1234 is credited with Rs.${amount} on 12-08-26 by UPI Ref ${ref}. Avl Bal Rs.10,000.00 -DEMO BANK`

function candidate(body: string, id: number): CandidateSms {
  const type = isTransactionCandidate(body) as TransactionType
  const sms = { id: String(id), body, address: 'AD-DEMOBK-S', date: 1_700_000_000_000 + id, read: true, type: 1 }
  return { sms, normalized: normalizeSMSTemplate(body), type }
}

describe('draftPatterns', () => {
  const messages = [debited('250.00', '111'), debited('99.00', '222'), credited('5,000.00', '333')]
  const candidates = messages.map(candidate)

  it('is given a debit and a credit that are alike enough to be one group', () => {
    expect(candidates.map(({ type }) => type)).toEqual([
      TRANSACTION_TYPE.Debit,
      TRANSACTION_TYPE.Debit,
      TRANSACTION_TYPE.Credit,
    ])
    const [debit, , credit] = candidates.map(({ normalized }) => bigrams(normalized))
    expect(diceSimilarity(debit, credit)).toBeGreaterThanOrEqual(GROUPING_MATCH_THRESHOLD)
    expect(mergeSimilarGroups(groupByTemplate(candidates, (c) => c.normalized))).toHaveLength(1)
  })

  it('drafts money out and money in apart, each with its own direction', () => {
    const drafts = draftPatterns(candidates)

    expect(drafts.map(({ patternType, occurrences }) => [patternType, occurrences])).toEqual([
      [TRANSACTION_TYPE.Debit, 2],
      [TRANSACTION_TYPE.Credit, 1],
    ])
    expect(drafts.map(({ id }) => id)).toEqual(['1', '2'])
    expect(drafts[0].transactions.map(({ body }) => body)).toEqual(messages.slice(0, 2))
    expect(drafts[1].transactions.map(({ body, type }) => [body, type])).toEqual([
      [messages[2], TRANSACTION_TYPE.Credit],
    ])
  })

  it('puts the larger group first, whatever its direction', () => {
    const more = [credited('10.00', '444'), credited('20.00', '555')].map((body, i) => candidate(body, 10 + i))

    expect(draftPatterns([...candidates, ...more]).map(({ patternType }) => patternType)).toEqual([
      TRANSACTION_TYPE.Credit,
      TRANSACTION_TYPE.Debit,
    ])
  })
})
