import { Stack } from 'expo-router'

// Settings and About draw their own app bar.
export default function SettingsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />
}
