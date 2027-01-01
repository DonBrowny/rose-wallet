import { approvalBanner, approvedToast, exampleNumbers, exampleToOpen } from './approval-words'

describe('the words of a refused approval (#278)', () => {
  it('counts examples from 1', () => {
    expect(exampleNumbers([1])).toBe('example 2')
    expect(exampleNumbers([1, 2])).toBe('examples 2 and 3')
    expect(exampleNumbers([0, 1, 2])).toBe('examples 1, 2 and 3')
  })

  it('says when Rose would read no merchant', () => {
    expect(approvalBanner({ kind: 'wrong', field: 'merchant', example: 0, tagged: 'BLUE', read: null })).toEqual({
      title: 'Rose would read example 1 wrong',
      text: 'You tagged “BLUE”. Rose would read no merchant. Check the tags, then approve again.',
    })
  })

  it('says it of one example that can’t be read', () => {
    expect(approvalBanner({ kind: 'unread', examples: [1] })).toEqual({
      title: 'Rose can’t read example 2',
      text: 'It is worded differently from the others. Check the tags. If they are right, go back: these messages stay in the review.',
    })
  })

  it('keeps today’s words for any other failure', () => {
    expect(approvalBanner('failed').title).toBe('Rose couldn’t learn this format')
  })

  it('opens the example it names first', () => {
    expect(exampleToOpen({ kind: 'wrong', field: 'amount', example: 2, tagged: 1, read: 2 })).toBe(2)
    expect(exampleToOpen({ kind: 'unread', examples: [1, 2] })).toBe(1)
  })

  it('says in the toast what Rose still asks about, for a new format and for Redo', () => {
    expect(approvedToast(true, [])).toBe('Format in use')
    expect(approvedToast(false, [])).toBe('Format updated')
    expect(approvedToast(true, [2])).toBe('Format in use. Rose still asks about messages like example 3.')
    expect(approvedToast(false, [1])).toBe('Format updated. Rose still asks about messages like example 2.')
  })
})
