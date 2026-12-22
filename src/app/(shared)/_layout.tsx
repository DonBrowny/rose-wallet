import { useHeaderOptions } from '@/hooks/use-header-options'
import { useScreenHeaderOptions } from '@/hooks/use-screen-header-options'
import { Stack } from 'expo-router'

export default function SharedLayout() {
  const headerOptions = useHeaderOptions()
  const patternReviewOptions = useScreenHeaderOptions({ title: 'Pattern Review', headerShown: false })
  const gettingStartedOptions = useScreenHeaderOptions({ title: 'Getting Started', headerShown: false })
  const importStatementOptions = useScreenHeaderOptions({ title: 'Import Statement' })
  const statementImportsOptions = useScreenHeaderOptions({ title: 'Past Imports' })
  const statementTemplatesOptions = useScreenHeaderOptions({ title: 'Statement Templates' })

  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Screen
        name='pattern-review'
        options={patternReviewOptions}
      />
      <Stack.Screen
        name='getting-started'
        options={gettingStartedOptions}
      />
      {/* Redesigned screens draw their own app bar. */}
      <Stack.Screen
        name='add-expense'
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name='expenses'
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name='patterns'
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name='message-format/[id]'
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name='categories'
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name='history'
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name='home-strip'
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name='expense/[id]/index'
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name='expense/[id]/edit'
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name='manual-entry'
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name='import-statement'
        options={importStatementOptions}
      />
      <Stack.Screen
        name='statement-imports'
        options={statementImportsOptions}
      />
      <Stack.Screen
        name='statement-templates'
        options={statementTemplatesOptions}
      />
    </Stack>
  )
}
