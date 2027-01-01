import { formatsBannerWords } from './formats-banner-words'

describe('formatsBannerWords', () => {
  it('is no banner without formats to review or to teach again', () => {
    expect(formatsBannerWords()).toBeNull()
    expect(formatsBannerWords(0, 0)).toBeNull()
  })

  it('counts the formats to review, as before #283', () => {
    expect(formatsBannerWords(3)).toEqual({
      title: '3 message formats to review',
      text: 'Rose can then add spends by itself when sure',
    })
    expect(formatsBannerWords(1)?.title).toBe('1 message format to review')
  })

  it('says it when only formats in use no longer read their newest messages (#283)', () => {
    expect(formatsBannerWords(0, 1)).toEqual({
      title: '1 message format to teach again',
      text: 'Rose can’t read its newest messages',
    })
    expect(formatsBannerWords(0, 2)).toEqual({
      title: '2 message formats to teach again',
      text: 'Rose can’t read their newest messages',
    })
  })

  it('counts them with the formats to review when some wait', () => {
    expect(formatsBannerWords(2, 1)).toEqual({
      title: '3 message formats to review',
      text: '1 can’t read its newest messages',
    })
    expect(formatsBannerWords(1, 2)?.text).toBe('2 can’t read their newest messages')
  })
})
