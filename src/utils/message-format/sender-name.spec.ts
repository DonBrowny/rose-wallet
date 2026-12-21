import { senderName } from './sender-name'

describe('senderName', () => {
  it.each([
    ['AD-HDFCBK-S', 'HDFC Bank'],
    ['VM-ICICIT-S', 'ICICI Bank'],
    ['JD-SBIUPI-S', 'SBI'],
    ['AX-AXISBK-T', 'Axis Bank'],
    ['VK-KOTAKB-S', 'Kotak Bank'],
    ['VM-PAYTMB-S', 'PAYTMB'],
    ['HDFCBK', 'HDFCBK'],
    [' ', 'Unknown sender'],
    [undefined, 'Unknown sender'],
  ])('names %p %p', (sender, name) => {
    expect(senderName(sender)).toBe(name)
  })
})
