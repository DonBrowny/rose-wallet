import { Platform } from 'react-native'
import { checkSMSPermission as expoCheckPermission, type PermissionResult } from 'rose-sms-reader'

export class SMSPermissionService {
  static async checkPermission(): Promise<PermissionResult> {
    if (Platform.OS !== 'android') {
      return {
        granted: false,
        canAskAgain: false,
        message: 'SMS reading is only supported on Android devices',
      }
    }

    try {
      const result = await expoCheckPermission()
      return {
        granted: result.granted,
        canAskAgain: result.canAskAgain,
        message: result.message,
      }
    } catch (error) {
      return {
        granted: false,
        canAskAgain: false,
        message: `Error checking SMS permission: ${error}`,
      }
    }
  }
}
