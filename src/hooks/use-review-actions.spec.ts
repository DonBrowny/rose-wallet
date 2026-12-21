import { Alert } from 'react-native'
import { askSameTransaction } from './use-review-actions'

// Add, Skip and Undo are tested on a real database in sms-review-screen.spec.tsx.
jest.mock('rose-sms-reader', () => ({}))

describe('askSameTransaction', () => {
  const match = {
    existingId: 4,
    confidence: 'weak' as const,
    amount: 200,
    occurredAt: new Date(2026, 2, 3),
    source: 'statement' as const,
    merchantName: null,
  }

  it.each([
    ['Same', true],
    ['Different', false],
  ])('resolves %s as %s', async (button, expected) => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.find((b) => b.text === button)?.onPress?.()
    })

    await expect(askSameTransaction(match)).resolves.toBe(expected)
    expect(alert.mock.calls[0][1]).toBe('This looks like the ₹200 on 3 Mar from your statement. Same transaction?')
    alert.mockRestore()
  })
})
