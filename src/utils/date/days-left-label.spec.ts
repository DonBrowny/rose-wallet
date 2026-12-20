import { daysLeftLabel } from './days-left-label'

describe('daysLeftLabel', () => {
  it.each([
    [14, '14 days left'],
    [1, '1 day left'],
  ])('%i', (days, label) => expect(daysLeftLabel(days)).toBe(label))
})
