import type { ApprovalProblem } from '@/types/format-approval'
import { exampleNumbers } from '@/utils/message-format/approval-words'

/** Approve refused the tags: `problem` says which example, and what Rose would read there. */
export class FormatApprovalError extends Error {
  readonly problem: ApprovalProblem

  constructor(problem: ApprovalProblem) {
    super(
      problem.kind === 'wrong'
        ? `Rose would read another ${problem.field} in ${exampleNumbers([problem.example])}`
        : `Rose can't read ${exampleNumbers(problem.examples)}`
    )
    this.name = 'FormatApprovalError'
    this.problem = problem
  }
}

/** What goes to the log of a failed approval: for a refusal, its kind and example numbers, never a value. */
export function approvalLogLine(error: unknown): unknown {
  if (!(error instanceof FormatApprovalError)) return error
  const { problem } = error
  return problem.kind === 'wrong'
    ? { kind: 'wrong', field: problem.field, example: problem.example + 1 }
    : { kind: 'unread', examples: problem.examples.map((at) => at + 1) }
}
