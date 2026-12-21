import { useHeaderOptions } from '@/hooks/use-header-options'
import { useScreenHeaderOptions } from '@/hooks/use-screen-header-options'
import { Stack } from 'expo-router'

export default function SharedLayout() {
  const headerOptions = useHeaderOptions()
  const addExpenseOptions = useScreenHeaderOptions({ title: 'Add Expense' })
  const patternsOptions = useScreenHeaderOptions({ title: 'SMS Patterns' })
  const patternReviewOptions = useScreenHeaderOptions({ title: 'Pattern Review', headerShown: false })
  const gettingStartedOptions = useScreenHeaderOptions({ title: 'Getting Started', headerShown: false })
  const importStatementOptions = useScreenHeaderOptions({ title: 'Import Statement' })
  const manualEntryOptions = useScreenHeaderOptions({ title: 'Type it in' })
  const statementImportsOptions = useScreenHeaderOptions({ title: 'Past Imports' })
  const statementTemplatesOptions = useScreenHeaderOptions({ title: 'Statement Templates' })

  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Screen
        name='add-expense'
        options={addExpenseOptions}
      />
      <Stack.Screen
        name='patterns'
        options={patternsOptions}
      />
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
        name='expenses'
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
        name='import-statement'
        options={importStatementOptions}
      />
      <Stack.Screen
        name='manual-entry'
        options={manualEntryOptions}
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
