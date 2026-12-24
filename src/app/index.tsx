import { HomeScreen } from '@/screens/home-screen/home-screen'
import { getSQLite } from '@/services/database/db'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { Redirect, useIsFocused } from 'expo-router'

let useDrizzleStudioDev = () => {}
if (__DEV__) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { useDrizzleStudio } = require('expo-drizzle-studio-plugin')
  // The database the root layout has opened, and not when this file loads: an error there could not be shown.
  useDrizzleStudioDev = () => useDrizzleStudio(getSQLite())
}

// Home is the hub and the first screen: everything else opens on top of it, and Back from here leaves the app.
// Before the first run is finished it sends the user to onboarding instead. It sits under a screen
// opened cold from a link before that screen has run, so it reads the setting again each time it is focused.
export default function Index() {
  useDrizzleStudioDev()
  useIsFocused()

  if (!storage.getBoolean(MMKV_KEYS.APP.ONBOARDING_COMPLETED)) {
    return <Redirect href='/onboarding' />
  }
  return <HomeScreen />
}
