import { DrizzleQueryError } from 'drizzle-orm/errors'
import { startErrorReason } from './start-error-reason'

describe('startErrorReason', () => {
  it('is the message of the error', () => {
    expect(startErrorReason(new Error('disk full'))).toBe('disk full')
  })

  it('is the error under the one Drizzle makes, whose message holds the values of the query', () => {
    const cause = new Error('Error code 19: UNIQUE constraint failed: merchants.name')
    const error = new DrizzleQueryError('insert into merchants (name) values (?)', ['Corner Dairy'], cause)

    expect(error.message).toContain('Corner Dairy')
    expect(startErrorReason(error)).toBe('Error code 19: UNIQUE constraint failed: merchants.name')
  })

  it('leaves the values of the query out when there is no error under it', () => {
    expect(startErrorReason(new DrizzleQueryError('select ?', ['Corner Dairy']))).toBe('Unknown error')
  })

  it.each([['Corner Dairy'], [undefined], [new Error('')]])('is unknown for %p', (error) => {
    expect(startErrorReason(error)).toBe('Unknown error')
  })

  it('ends when an error is its own cause', () => {
    const error = new Error('disk full')
    error.cause = error

    expect(startErrorReason(error)).toBe('disk full')
  })
})
