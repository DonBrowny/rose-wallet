import { NativeModule, requireNativeModule } from 'expo'
import { PermissionResult, RoseSmsReaderModuleEvents, SMSReadOptions, SMSReadResult } from './RoseSmsReader.types'

declare class RoseSmsReaderModule extends NativeModule<RoseSmsReaderModuleEvents> {
  checkSMSPermission(): Promise<PermissionResult>
  requestSMSPermission(): Promise<PermissionResult>
  readSMS(options: SMSReadOptions): Promise<SMSReadResult>
  isAvailable(): Promise<boolean>
  officeSpinHash(algorithm: string, saltBase64: string, passwordBase64: string, spinCount: number): Promise<string>
}

// This call loads the native module object from the JSI.
export default requireNativeModule<RoseSmsReaderModule>('RoseSmsReader')
