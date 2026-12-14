import { PermissionResult, SMSReadOptions, SMSReadResult } from './RoseSmsReader.types'
import RoseSmsReaderModule from './RoseSmsReaderModule'

export function checkSMSPermission(): Promise<PermissionResult> {
  return RoseSmsReaderModule.checkSMSPermission()
}

export function requestSMSPermission(): Promise<PermissionResult> {
  return RoseSmsReaderModule.requestSMSPermission()
}

export function readSMS(options: SMSReadOptions): Promise<SMSReadResult> {
  return RoseSmsReaderModule.readSMS(options)
}

export function isAvailable(): Promise<boolean> {
  return RoseSmsReaderModule.isAvailable()
}

/**
 * The ECMA-376 password hash of a password-protected Office file, computed natively.
 * Salt, password (UTF-16LE) and result are base64. Android only.
 */
export function officeSpinHash(
  algorithm: 'SHA1' | 'SHA256' | 'SHA384' | 'SHA512',
  saltBase64: string,
  passwordBase64: string,
  spinCount: number
): Promise<string> {
  return RoseSmsReaderModule.officeSpinHash(algorithm, saltBase64, passwordBase64, spinCount)
}
