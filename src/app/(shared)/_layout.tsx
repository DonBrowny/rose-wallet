import { AppBarHeader } from '@/ui/molecules/app-bar/app-bar'
import { Stack } from 'expo-router'

// Every screen has the AppBar as its header. Screens built from the redesign draw it themselves (headerShown off);
// the statement screens, not rebuilt yet, get it here, titled like their Settings rows.
export default function SharedLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, header: (props) => <AppBarHeader {...props} /> }}>
      <Stack.Screen
        name='import-statement'
        options={{ headerShown: true, title: 'Import a statement' }}
      />
      <Stack.Screen
        name='statement-imports'
        options={{ headerShown: true, title: 'Past imports' }}
      />
      <Stack.Screen
        name='statement-templates'
        options={{ headerShown: true, title: 'Statement templates' }}
      />
    </Stack>
  )
}
