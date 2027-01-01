import { approvalLogLine, FormatApprovalError } from './format-approval-error'

describe('FormatApprovalError (#278)', () => {
  const wrong = new FormatApprovalError({
    kind: 'wrong',
    field: 'merchant',
    example: 1,
    tagged: 'BLUE',
    read: 'BLUE TOKAI',
  })

  it('says the kind and the example in its message, without a value', () => {
    expect(wrong.message).toBe('Rose would read another merchant in example 2')
    expect(new FormatApprovalError({ kind: 'unread', examples: [1, 2] }).message).toBe(
      "Rose can't read examples 2 and 3"
    )
  })

  it('logs its kind and example numbers only', () => {
    expect(approvalLogLine(wrong)).toEqual({ kind: 'wrong', field: 'merchant', example: 2 })
    expect(JSON.stringify(approvalLogLine(wrong))).not.toContain('BLUE')
    expect(approvalLogLine(new FormatApprovalError({ kind: 'unread', examples: [0] }))).toEqual({
      kind: 'unread',
      examples: [1],
    })
  })

  it('logs any other error as it is', () => {
    const other = new Error('disk full')
    expect(approvalLogLine(other)).toBe(other)
  })
})
