import { allowSmsAccess } from '@/services/sms-parsing/allow-sms-access'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { useEffect, useState } from 'react'

/**
 * Whether Rose may read SMS: undefined until it is known. Checked again whenever `now` changes (useToday: on focus,
 * and when the app comes back). `allow` asks for it, and resolves to whether it is granted.
 */
export function useSmsAccess(now: Date) {
  const [granted, setGranted] = useState<boolean>()

  useEffect(() => {
    let isCurrent = true
    SMSPermissionService.checkPermission().then((result) => {
      if (isCurrent) setGranted(result.granted)
    })
    return () => {
      isCurrent = false
    }
  }, [now])

  async function allow(): Promise<boolean> {
    const isGranted = await allowSmsAccess()
    setGranted(isGranted)
    return isGranted
  }

  return { granted, allow }
}
