import type { ReviewSpend, SameExpenseQuestion } from '@/types/review-spend'
import { UNKNOWN_MERCHANT } from './expense-title'

/** The merchant a spend shows, or null when its message names none. */
export function spendMerchant(merchant: string): string | null {
  return merchant === UNKNOWN_MERCHANT ? null : merchant
}

interface SameExpenseFacts {
  spend: Pick<ReviewSpend, 'merchant' | 'category'>
  isCategoryPicked: boolean
  recorded: Pick<SameExpenseQuestion['recorded'], 'merchant' | 'category'>
}

/**
 * What "Same expense" does with the recorded one, as commitSmsSave does it: it keeps its merchant and its category. It
 * gets those of the spend when it has none, and the category when the user picked one on the card.
 * "Same expense keeps “Chai with Ravi” under Food."
 */
export function sameExpenseLine({ spend, isCategoryPicked, recorded }: SameExpenseFacts): string {
  const newName = recorded.merchant === null ? spendMerchant(spend.merchant) : null
  const category = isCategoryPicked ? spend.category.name : (recorded.category ?? spend.category.name)
  // An expense with no category stays Uncategorized when the spend has none either.
  const isKept = category === (recorded.category ?? 'Uncategorized')

  if (newName !== null)
    return `Same expense names it “${newName}” and ${isKept ? 'keeps' : 'files'} it under ${category}.`
  if (recorded.merchant === null) return `Same expense ${isKept ? 'keeps' : 'files'} it under ${category}.`
  return `Same expense keeps “${recorded.merchant}” ${isKept ? '' : 'and files it '}under ${category}.`
}

/** The same for a spend read from a screenshot, which the recorded expense gets too, unless it has one. */
export function sameExpenseWithScreenshotLine(
  facts: SameExpenseFacts & { recorded: { hasScreenshot?: boolean } }
): string {
  if (facts.recorded.hasScreenshot) return 'Same expense leaves it as it is, with the screenshot it has.'
  return sameExpenseLine(facts).replace(/\.$/, ', and adds the screenshot to it.')
}
