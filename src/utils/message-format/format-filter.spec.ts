import { PATTERN_STATUS } from '@/db/schema'
import { filterFormats, FORMAT_FILTERS, sortFormats } from './format-filter'

const formats = [
  { id: 1, status: PATTERN_STATUS.NeedsReview },
  { id: 2, status: PATTERN_STATUS.Approved },
  { id: 3, status: PATTERN_STATUS.Rejected },
  { id: 4, status: PATTERN_STATUS.NeedsReview },
]

describe('filterFormats', () => {
  it('gives the formats of each filter', () => {
    expect(FORMAT_FILTERS.map((filter) => filterFormats(formats, filter).map(({ id }) => id))).toEqual([
      [1, 2, 3, 4],
      [1, 4],
      [2],
      [3],
    ])
  })
})

describe('sortFormats', () => {
  it('puts Needs review first, then In use, then Ignored, and the most messages first in each', () => {
    const counts = [
      { id: 1, status: PATTERN_STATUS.Rejected, messages: 90 },
      { id: 2, status: PATTERN_STATUS.Approved, messages: 5 },
      { id: 3, status: PATTERN_STATUS.NeedsReview, messages: 1 },
      { id: 4, status: PATTERN_STATUS.Approved, messages: 40 },
      { id: 5, status: PATTERN_STATUS.NeedsReview, messages: 3 },
    ]

    expect(sortFormats(counts).map(({ id }) => id)).toEqual([5, 3, 4, 2, 1])
  })

  it('puts a format in use that can’t read its newest messages first among those in use (#283)', () => {
    const counts = [
      { id: 1, status: PATTERN_STATUS.Approved, messages: 40 },
      { id: 2, status: PATTERN_STATUS.Approved, messages: 5, stoppedReading: true },
      { id: 3, status: PATTERN_STATUS.NeedsReview, messages: 1 },
      { id: 4, status: PATTERN_STATUS.Rejected, messages: 9, stoppedReading: true },
    ]

    expect(sortFormats(counts).map(({ id }) => id)).toEqual([3, 2, 1, 4])
  })
})
