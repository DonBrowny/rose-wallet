import type { ApprovalProblem } from '@/types/format-approval'

/** The example numbers as the user counts them: "example 2", "examples 2 and 3". */
export function exampleNumbers(examples: readonly number[]): string {
  const numbers = examples.map((at) => String(at + 1))
  if (numbers.length === 1) return `example ${numbers[0]}`
  return `examples ${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}`
}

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
