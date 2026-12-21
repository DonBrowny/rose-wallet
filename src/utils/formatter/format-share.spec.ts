import { formatShare } from './format-share'

describe('formatShare', () => {
  it('gives the share to one decimal', () => {
    expect(formatShare(480, 40000)).toBe('1.2%')
    expect(formatShare(560, 62222)).toBe('0.9%')
  })

  it('drops a trailing zero', () => {
    expect(formatShare(500, 1000)).toBe('50%')
    expect(formatShare(500, 500)).toBe('100%')
  })

  it('says <0.1% for a share that would round to nothing', () => {
    expect(formatShare(1, 100000)).toBe('<0.1%')
  })

  it('is null without a total', () => {
    expect(formatShare(100, 0)).toBeNull()
  })
})
