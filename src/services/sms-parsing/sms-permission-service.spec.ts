import { Platform } from 'react-native'
import { checkSMSPermission } from 'rose-sms-reader'
import { SMSPermissionService } from './sms-permission-service'

jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
}))

jest.mock('rose-sms-reader', () => ({
  checkSMSPermission: jest.fn(),
}))

const checkPermissionMock = checkSMSPermission as unknown as jest.Mock

describe('SMSPermissionService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('checkPermission', () => {
    it('returns unsupported on non-android', async () => {
      ;(Platform as any).OS = 'ios'
      const res = await SMSPermissionService.checkPermission()
      expect(res).toEqual({
        granted: false,
        canAskAgain: false,
        message: 'SMS reading is only supported on Android devices',
      })
    })

    it('delegates to native check on android', async () => {
      ;(Platform as any).OS = 'android'
      checkPermissionMock.mockResolvedValueOnce({ granted: true, canAskAgain: true, message: 'ok' })
      const res = await SMSPermissionService.checkPermission()
      expect(checkPermissionMock).toHaveBeenCalled()
      expect(res).toEqual({ granted: true, canAskAgain: true, message: 'ok' })
    })

    it('returns formatted error on exception', async () => {
      ;(Platform as any).OS = 'android'
      checkPermissionMock.mockRejectedValueOnce(new Error('boom'))
      const res = await SMSPermissionService.checkPermission()
      expect(res.granted).toBe(false)
      expect(res.canAskAgain).toBe(false)
      expect(res.message).toContain('Error checking SMS permission:')
    })
  })
})
