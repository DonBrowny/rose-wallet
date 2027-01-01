import { SMSPermissionService } from './sms-permission-service'
import { SMSReaderService } from './sms-reader-service'
import { SMSService } from './sms-service'

jest.mock('./sms-permission-service', () => ({
  SMSPermissionService: {
    checkPermission: jest.fn(),
  },
}))

jest.mock('./sms-reader-service', () => ({
  SMSReaderService: {
    readSMS: jest.fn(),
  },
}))

describe('SMSService', () => {
  const permissionSvc = SMSPermissionService as jest.Mocked<typeof SMSPermissionService>
  const readerSvc = SMSReaderService as jest.Mocked<typeof SMSReaderService>

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('getTransactionalSMS', () => {
    it('returns failure when permission denied', async () => {
      permissionSvc.checkPermission.mockResolvedValueOnce({
        granted: false,
        canAskAgain: false,
        message: 'Denied',
      })

      const res = await SMSService.getTransactionalSMS({ startTimestamp: 1, endTimestamp: 2 })
      expect(res.success).toBe(false)
      expect(res.sms).toEqual([])
      expect(res.errors).toEqual(['Denied'])
    })

    it('returns failure when readSMS fails', async () => {
      permissionSvc.checkPermission.mockResolvedValueOnce({
        granted: true,
        canAskAgain: true,
        message: '',
      })
      readerSvc.readSMS.mockResolvedValueOnce({
        success: false,
        messages: [],
        error: 'read error',
        totalCount: 0,
      })

      const res = await SMSService.getTransactionalSMS({ startTimestamp: 1, endTimestamp: 2 })
      expect(res.success).toBe(false)
      expect(res.errors).toEqual(['read error'])
    })

    it('filters messages to transactional senders', async () => {
      permissionSvc.checkPermission.mockResolvedValueOnce({
        granted: true,
        canAskAgain: true,
        message: '',
      })
      readerSvc.readSMS.mockResolvedValueOnce({
        success: true,
        totalCount: 3,
        messages: [
          { id: '1', body: 'bank sms', address: 'AD-HDFCBK-T', date: 1, read: true, type: 1 },
          { id: '2', body: 'personal sms', address: '+910000000000', date: 2, read: true, type: 1 },
          { id: '3', body: 'service sms', address: 'BZ-SBIINB-S', date: 3, read: true, type: 1 },
        ],
      })

      const res = await SMSService.getTransactionalSMS({ startTimestamp: 1, endTimestamp: 2 })
      expect(res.success).toBe(true)
      expect(res.totalSMSRead).toBe(3)
      expect(res.filteredSMSCount).toBe(2)
      expect(res.sms.map((s) => s.id)).toEqual(['1', '3'])
    })

    // #280
    it('passes the new sender shapes of a mixed inbox, and drops promotions, numbers and contacts', async () => {
      permissionSvc.checkPermission.mockResolvedValueOnce({ granted: true, canAskAgain: true, message: '' })
      const senders = [
        'VM-HDFC-S',
        'JD-ICICIBANK-T',
        'AD-HDFCBK',
        'AD-HDFCBK-P',
        'AD-ICICIB-G',
        'AD-600000',
        'HDFCBK',
        '+910000000000',
        '56767',
        'Mom',
        'AD-SBIUPI-S',
      ]
      readerSvc.readSMS.mockResolvedValueOnce({
        success: true,
        totalCount: senders.length,
        messages: senders.map((address, at) => ({ id: address, body: 'sms', address, date: at, read: true, type: 1 })),
      })

      const res = await SMSService.getTransactionalSMS({ startTimestamp: 1, endTimestamp: 2 })
      expect(res.sms.map((s) => s.address)).toEqual(['VM-HDFC-S', 'JD-ICICIBANK-T', 'AD-HDFCBK', 'AD-SBIUPI-S'])
      expect(res.filteredSMSCount).toBe(4)
    })

    it('handles unexpected errors', async () => {
      permissionSvc.checkPermission.mockImplementationOnce(() => {
        throw new Error('boom')
      })

      const res = await SMSService.getTransactionalSMS({ startTimestamp: 1, endTimestamp: 2 })
      expect(res.success).toBe(false)
      expect(res.errors[0]).toContain('Unexpected error: boom')
    })
  })
})
