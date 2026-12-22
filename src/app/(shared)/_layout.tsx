import { Stack } from 'expo-router'

// Every screen draws its own AppBar.
export default function SharedLayout() {
  return <Stack screenOptions={{ headerShown: false }} />
}
