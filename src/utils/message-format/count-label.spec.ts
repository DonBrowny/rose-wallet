import { countLabel } from './count-label'

describe('countLabel', () => {
  it.each([
    [0, '0 messages'],
    [1, '1 message'],
    [1284, '1,284 messages'],
    [120000, '1,20,000 messages'],
  ])('%d', (count, label) => {
    expect(countLabel(count, 'message')).toBe(label)
  })
})
