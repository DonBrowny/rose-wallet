import { formatCount } from '@/utils/expense/more-spends-text'

/** What the banner that leads to Message formats says: its title and its second line. Null: there is no banner. */
export interface FormatsBannerWords {
  title: string
  text: string
}

const formats = (count: number) => `${formatCount(count)} message ${count === 1 ? 'format' : 'formats'}`
const newest = (count: number) => `Rose can’t read ${count === 1 ? 'its' : 'their'} newest messages`

/**
 * The formats to review, and those in use that no longer read their newest messages (#283). With only the latter: "1
 * message format to teach again". With both, they count together, and the second line names the latter.
 */
export function formatsBannerWords(toReview = 0, toTeach = 0): FormatsBannerWords | null {
  if (toTeach === 0 && toReview === 0) return null
  // Only a scan adds by itself, and only what is sure: "can".
  if (toTeach === 0)
    return { title: `${formats(toReview)} to review`, text: 'Rose can then add spends by itself when sure' }
  if (toReview === 0) return { title: `${formats(toTeach)} to teach again`, text: newest(toTeach) }
  return {
    title: `${formats(toReview + toTeach)} to review`,
    text: `${formatCount(toTeach)} ${toTeach === 1 ? 'can’t read its' : 'can’t read their'} newest messages`,
  }
}
