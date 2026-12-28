import type { ImageLine } from '@/types/read-image'
import { orderLines } from './order-lines'

function line(text: string, x: number, y: number, height = 36): ImageLine {
  return { text, box: { x, y, width: 200, height }, words: [] }
}
const texts = (lines: ImageLine[]) => orderLines(lines).map(({ text }) => text)

describe('orderLines', () => {
  it('puts lines from top to bottom', () => {
    expect(texts([line('Paid', 500, 460), line('BHIM', 200, 180), line('₹315.00', 300, 540, 120)])).toEqual([
      'BHIM',
      'Paid',
      '₹315.00',
    ])
  })

  it('reads two columns row by row, also when the right one is a little higher', () => {
    const lines = [
      line('Transaction ID', 116, 966),
      line('081234567890', 116, 1026),
      line('Date & Time', 575, 963),
      line('14th Dec 26,', 575, 1024),
      line('09:08 am', 575, 1077),
    ]
    expect(texts(lines)).toEqual(['Transaction ID', 'Date & Time', '081234567890', '14th Dec 26,', '09:08 am'])
  })

  it('keeps lines apart that only touch, as an account under its bank', () => {
    expect(texts([line('XXXX4321', 200, 1500, 44), line('Bank Of Baroda', 210, 1462, 44)])).toEqual([
      'Bank Of Baroda',
      'XXXX4321',
    ])
  })

  it('takes a small text beside a large one as the same row', () => {
    expect(texts([line('1,250', 380, 590, 130), line('₹', 320, 620, 75)])).toEqual(['₹', '1,250'])
  })

  it('leaves what it was given alone', () => {
    const lines = [line('b', 0, 100), line('a', 0, 0)]
    orderLines(lines)
    expect(lines.map(({ text }) => text)).toEqual(['b', 'a'])
    expect(orderLines([])).toEqual([])
  })
})
