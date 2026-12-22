import { HomeScreen } from '@/screens/home-screen/home-screen'
import { DB_NAME } from '@/types/constants'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { Redirect, useIsFocused } from 'expo-router'
import * as SQLite from 'expo-sqlite'

const db = SQLite.openDatabaseSync(DB_NAME)

type UseDrizzleStudio = (db: unknown) => void
let useDrizzleStudioDev: UseDrizzleStudio = () => {}
if (__DEV__) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { useDrizzleStudio } = require('expo-drizzle-studio-plugin')
  useDrizzleStudioDev = useDrizzleStudio
}

// Home is the hub and the first screen: everything else opens on top of it, and Back from here leaves the app.
// Before the first run is finished it sends the user to onboarding or getting started instead. It sits under a screen
// opened cold from a link before that screen has run, so it reads the settings again each time it is focused.
export default function Index() {
  useDrizzleStudioDev(db)
  useIsFocused()

  if (!storage.getBoolean(MMKV_KEYS.APP.ONBOARDING_COMPLETED)) {
    return <Redirect href='/onboarding' />
  }
  if (!storage.getBoolean(MMKV_KEYS.APP.GETTING_STARTED_SEEN)) {
    return <Redirect href='/getting-started' />
  }
  return <HomeScreen />
}
