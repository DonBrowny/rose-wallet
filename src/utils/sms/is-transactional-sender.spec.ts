import { isSenderWithoutSuffix, isTransactionalSender } from './is-transactional-sender'

describe('isTransactionalSender', () => {
  describe('transactional suffix (-T)', () => {
    it('returns true for transactional senders', () => {
      expect(isTransactionalSender('AD-HDFCBK-T')).toBe(true)
      expect(isTransactionalSender('BZ-SBIINB-T')).toBe(true)
      expect(isTransactionalSender('DL-SWIGGY-T')).toBe(true)
      expect(isTransactionalSender('MH-AMAZON-T')).toBe(true)
    })

    it('returns true for lowercase format', () => {
      expect(isTransactionalSender('ad-hdfcbk-t')).toBe(true)
      expect(isTransactionalSender('bz-sbiinb-t')).toBe(true)
    })
  })

  describe('service suffix (-S)', () => {
    it('returns true for service senders', () => {
      expect(isTransactionalSender('AD-HDFCBK-S')).toBe(true)
      expect(isTransactionalSender('BZ-SBIINB-S')).toBe(true)
      expect(isTransactionalSender('DL-PAYTMB-S')).toBe(true)
    })

    it('returns true for lowercase format', () => {
      expect(isTransactionalSender('ad-hdfcbk-s')).toBe(true)
    })
  })

  describe('excluded suffixes', () => {
    it('returns false for promotional suffix (-P)', () => {
      expect(isTransactionalSender('AD-HDFCBK-P')).toBe(false)
      expect(isTransactionalSender('BZ-SBIINB-P')).toBe(false)
    })

    it('returns false for government suffix (-G)', () => {
      expect(isTransactionalSender('AD-ICICIB-G')).toBe(false)
      expect(isTransactionalSender('DL-GOVTIN-G')).toBe(false)
    })
  })

  describe('invalid formats', () => {
    it('returns false for a code of 2 or of 10 characters', () => {
      expect(isTransactionalSender('AD-HD-T')).toBe(false)
      expect(isTransactionalSender('AD-HDFCBANKIN-T')).toBe(false)
      expect(isTransactionalSender('AD-HD')).toBe(false)
      expect(isTransactionalSender('AD-HDFCBANKIN')).toBe(false)
    })

    it('returns false for wrong length circle code', () => {
      expect(isTransactionalSender('A-HDFCBK-T')).toBe(false) // 1 char
      expect(isTransactionalSender('ADD-HDFCBK-T')).toBe(false) // 3 chars
    })

    it('returns false for a hyphen with no suffix after it, or another suffix', () => {
      expect(isTransactionalSender('AD-HDFCBK-')).toBe(false)
      expect(isTransactionalSender('AD-HDFCBK-X')).toBe(false)
      expect(isTransactionalSender('AD-HDFCBK-ST')).toBe(false)
    })

    it('returns false for a code of digits only without a suffix', () => {
      expect(isTransactionalSender('AD-600000')).toBe(false)
      expect(isTransactionalSender('VM-123')).toBe(false)
    })

    it('returns false for old format without circle code', () => {
      expect(isTransactionalSender('HDFCBK-T')).toBe(false)
      expect(isTransactionalSender('SBIINB-S')).toBe(false)
    })

    it('returns false for a phone number, a short code, a contact or a bare word', () => {
      expect(isTransactionalSender('+919876543210')).toBe(false)
      expect(isTransactionalSender('+910000000000')).toBe(false)
      expect(isTransactionalSender('9876543210')).toBe(false)
      expect(isTransactionalSender('56767')).toBe(false)
      expect(isTransactionalSender('SPAM')).toBe(false)
      expect(isTransactionalSender('HDFCBK')).toBe(false)
      expect(isTransactionalSender('Mom')).toBe(false)
      expect(isTransactionalSender('Ravi Kumar')).toBe(false)
      expect(isTransactionalSender('Ravi-Office')).toBe(false)
      expect(isTransactionalSender('Al-Amin')).toBe(false)
      expect(isTransactionalSender('Jo-Anne')).toBe(false)
      expect(isTransactionalSender('ad-hdfcbk')).toBe(false)
      expect(isTransactionalSender('HDFCBK-S(smsft)')).toBe(false)
    })

    it('handles edge cases', () => {
      expect(isTransactionalSender('')).toBe(false)
      expect(isTransactionalSender('   ')).toBe(false)
      expect(isTransactionalSender(null as unknown as string)).toBe(false)
      expect(isTransactionalSender(undefined as unknown as string)).toBe(false)
    })
  })

  describe('codes of 3 to 9 characters (#280)', () => {
    it.each(['AD-SBI-S', 'AD-AXIOF-S', 'AD-HDFCBK-S', 'JD-ICICIBANK-T', 'VM-HDFCBANKS-T'])('passes %s', (sender) => {
      expect(isTransactionalSender(sender)).toBe(true)
    })

    it.each(['AD-SBI', 'AD-AXIOF', 'AD-HDFCBK', 'JD-ICICIBANK', 'VM-HDFCBANKS', 'VM-HDFC', 'AD-600000-S'])(
      'passes %s',
      (sender) => {
        expect(isTransactionalSender(sender)).toBe(true)
      }
    )

    it('passes the shapes it refused before', () => {
      expect(isTransactionalSender('AD-HDFC-T')).toBe(true)
      expect(isTransactionalSender('AD-HDFCBANK-T')).toBe(true)
      expect(isTransactionalSender('AD-HDFCBK')).toBe(true)
    })
  })

  describe('isSenderWithoutSuffix', () => {
    it('is true only for a sender that passes without a suffix', () => {
      expect(isSenderWithoutSuffix('AD-HDFCBK')).toBe(true)
      expect(isSenderWithoutSuffix(' VM-HDFC ')).toBe(true)
      expect(isSenderWithoutSuffix('AD-HDFCBK-S')).toBe(false)
      expect(isSenderWithoutSuffix('AD-600000')).toBe(false)
      expect(isSenderWithoutSuffix('+919876543210')).toBe(false)
      expect(isSenderWithoutSuffix('')).toBe(false)
    })
  })

  describe('whitespace handling', () => {
    it('trims whitespace from input', () => {
      expect(isTransactionalSender('  AD-HDFCBK-T  ')).toBe(true)
      expect(isTransactionalSender('\tBZ-SBIINB-S\n')).toBe(true)
    })
  })
})
