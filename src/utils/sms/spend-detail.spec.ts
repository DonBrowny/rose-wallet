import { APOLLO, LONG, NOW, PVR, UNKNOWN } from '@/gallery/sample-spends'
import { spendDetail } from './spend-detail'

describe('spendDetail', () => {
  it.each([
    [APOLLO, 'Today · 6:20 PM · HDFC XX4412'],
    [PVR, 'Yesterday · 8:02 PM · HDFC XX4412'],
    [UNKNOWN, 'Fri, 14 Aug · 7:05 AM · PAYTMB'],
    [LONG, 'Wed, 12 Aug · 11:45 PM · THEVERYLONGCOOPERATIVEBANKNAME XX4412'],
  ])('says when and from which account', (spend, detail) => {
    expect(spendDetail(spend, NOW).replace(/\s/g, ' ')).toBe(detail)
  })
})
