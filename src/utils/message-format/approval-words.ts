import type { ApprovalProblem } from '@/types/format-approval'
import { formatCurrency } from '@/utils/formatter/format-currency'

/** The example numbers as the user counts them, from indexes that count from 0: "example 2", "examples 2 and 3". */
export function exampleNumbers(examples: readonly number[]): string {
  const numbers = examples.map((at) => String(at + 1))
  if (numbers.length === 1) return `example ${numbers[0]}`
  return `examples ${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}`
}

/** Any other failure, such as a failed save. */
export const APPROVE_FAILED = {
  title: 'Rose couldn’t learn this format',
  text: 'Check the amount and merchant in each example, then approve again.',
}

/** What the teaching screen's banner says when Approve refused the tags, or failed (#278). */
export function approvalBanner(problem: ApprovalProblem | 'failed'): { title: string; text: string } {
  if (problem === 'failed') return APPROVE_FAILED
  if (problem.kind === 'unread') {
    const many = problem.examples.length > 1
    return {
      title: `Rose can’t read ${exampleNumbers(problem.examples)}`,
      text: `${many ? 'They are' : 'It is'} worded differently from the others. Check the tags. If they are right, go back: these messages stay in the review.`,
    }
  }
  const title = `Rose would read ${exampleNumbers([problem.example])} wrong`
  const check = 'Check the tags, then approve again.'
  if (problem.field === 'amount') {
    const tagged = formatCurrency(problem.tagged, true)
    const read = formatCurrency(problem.read, true)
    return { title, text: `You tagged ${tagged}. Rose would read ${read}. ${check}` }
  }
  const read = problem.read === null ? 'no merchant' : `“${problem.read}”`
  return { title, text: `You tagged “${problem.tagged}”. Rose would read ${read}. ${check}` }
}

/** The example the screen opens for a refusal: the one the banner names first. */
export function exampleToOpen(problem: ApprovalProblem): number {
  return problem.kind === 'wrong' ? problem.example : problem.examples[0]
}

/** The toast after Approve: what Rose still asks about when an example isn't read. */
export function approvedToast(isNew: boolean, unread: readonly number[]): string {
  const done = isNew ? 'Format in use' : 'Format updated'
  if (unread.length === 0) return done
  return `${done}. Rose still asks about messages like ${exampleNumbers(unread)}.`
}
