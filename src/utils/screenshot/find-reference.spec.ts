import { asOneWord, writtenLine, type WrittenLine } from '@/test-utils/written-reading'
import { findReference } from './find-reference'

const LABEL = { text: 'UPI reference number', y: 100, x: 100 }
const referenceIn = (...lines: WrittenLine[]) => findReference(lines.map(writtenLine))

describe('findReference', () => {
  it.each(['UPI reference number', 'UPI transaction ID', 'UPI Ref. No.', 'Transaction ID', 'UTR', 'RRN'])(
    'at "%s", under it, after it and beside it',
    (text) => {
      const label = { ...LABEL, text }
      expect(referenceIn(label, { text: '609218852764', y: 160, x: 100 })).toBe('609218852764')
      expect(referenceIn({ ...label, text: `${text}: 609218852764` })).toBe('609218852764')
      expect(referenceIn(label, { text: '609218852764', y: 100, x: 700 })).toBe('609218852764')
    }
  )

  it('takes a letter O for the zero it is, and no zero at the start', () => {
    expect(referenceIn(LABEL, { text: 'O6351724O988 O', y: 160, x: 100 })).toBe('63517240988')
  })

  it('gives none that the model doubts: a wrong one is worse', () => {
    const line = writtenLine({ text: '609218852764', y: 160, x: 100 })
    const withDoubt = (at: number) =>
      asOneWord(
        line,
        line.words[0].characters.map((each, i) => (i === at ? { ...each, confidence: 0.3 } : each))
      )
    expect(findReference([writtenLine(LABEL), withDoubt(3)])).toBeNull()
    // But for a zero, which the model often doubts.
    expect(findReference([writtenLine(LABEL), withDoubt(1)])).toBe('609218852764')
  })

  it.each([['60921885276'], ['6092188527641'], ['MADEupQrVxZb']])('none in %s', (text) => {
    expect(referenceIn(LABEL, { text, y: 160, x: 100 })).toBeNull()
  })

  it('not the one of Google, and none without a label', () => {
    expect(
      referenceIn({ ...LABEL, text: 'Google transaction ID' }, { text: '609218852764', y: 160, x: 100 })
    ).toBeNull()
    expect(referenceIn({ text: '609218852764', y: 160, x: 100 })).toBeNull()
  })

  it('none when two differ', () => {
    const [one, other] = ['609218852764', '609218852765']
    expect(referenceIn({ ...LABEL, text: `UTR: ${one}` }, { ...LABEL, y: 400, text: `UTR: ${other}` })).toBeNull()
  })

  it('reads one in the text of a message', () => {
    expect(referenceIn({ text: 'Rs.45 debited. UPI Ref No 609218852764.', y: 100 })).toBe('609218852764')
  })
})
