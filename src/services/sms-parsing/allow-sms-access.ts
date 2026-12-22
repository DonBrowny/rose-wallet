import { Linking, PermissionsAndroid, TurboModuleRegistry, type Permission, type TurboModule } from 'react-native'

// React Native has this method, but PermissionsAndroid does not expose it.
interface PermissionsModule extends TurboModule {
  shouldShowRequestPermissionRationale: (permission: Permission) => Promise<boolean>
}

/**
 * Asks for SMS access with the system prompt, and resolves to whether it is granted. When Android no longer
 * shows the prompt (the user chose "Don't ask again"), opens the app's settings instead.
 */
export async function allowSmsAccess(): Promise<boolean> {
  const permission = PermissionsAndroid.PERMISSIONS.READ_SMS
  // After a first refusal Android still prompts, and reports never_ask_again if it is refused again. The
  // user has just answered then, so only a refusal from before opens the settings.
  const willPrompt =
    await TurboModuleRegistry.get<PermissionsModule>('PermissionsAndroid')?.shouldShowRequestPermissionRationale(
      permission
    )
  const result = await PermissionsAndroid.request(permission)

  if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN && !willPrompt) await Linking.openSettings()
  return result === PermissionsAndroid.RESULTS.GRANTED
}

/**
 * Onboarding's ask: the system prompt once, if SMS access is not allowed yet, and never the app's settings. Resolves
 * to whether it is granted; a refusal, or a prompt Android no longer shows, is false.
 */
export async function askSmsAccess(): Promise<boolean> {
  const permission = PermissionsAndroid.PERMISSIONS.READ_SMS
  try {
    if (await PermissionsAndroid.check(permission)) return true
    return (await PermissionsAndroid.request(permission)) === PermissionsAndroid.RESULTS.GRANTED
  } catch {
    return false
  }
}
