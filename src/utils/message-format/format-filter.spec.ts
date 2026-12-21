import { PATTERN_STATUS } from '@/db/schema'
import { filterFormats, FORMAT_FILTERS } from './format-filter'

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
