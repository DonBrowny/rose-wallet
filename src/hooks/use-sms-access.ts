import { allowSmsAccess } from '@/services/sms-parsing/allow-sms-access'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { useEffect, useState } from 'react'

/**
 * Whether Rose may read SMS: undefined until it is known. Checked again whenever `now` changes (useToday: on focus,
 * and when the app comes back). `check` checks it right now. `allow` asks for it. Both resolve to whether it is granted.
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

  async function check(): Promise<boolean> {
    const { granted: isGranted } = await SMSPermissionService.checkPermission()
    setGranted(isGranted)
    return isGranted
  }

  async function allow(): Promise<boolean> {
    const isGranted = await allowSmsAccess()
    setGranted(isGranted)
    return isGranted
  }

  return { granted, check, allow }
}
