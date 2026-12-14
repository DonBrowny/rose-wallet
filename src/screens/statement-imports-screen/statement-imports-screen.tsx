import { Loading } from '@/components/loading/loading'
import { StatementImportHistoryItem } from '@/components/statement-import-history-item/statement-import-history-item'
import { Text } from '@/components/ui/text/text'
import type { StatementImport } from '@/db/schema'
import { useStatementImports, useUndoStatementImport } from '@/hooks/use-statement-imports'
import { Alert, FlatList, View } from 'react-native'
import { styles } from './statement-imports-screen.styles'

/** Past statement imports, each with undo. */
export function StatementImportsScreen() {
  const { data: imports = [], isLoading } = useStatementImports()
  const undo = useUndoStatementImport()

  function confirmUndo(record: StatementImport) {
    Alert.alert(
      'Undo this import?',
      `This removes the ${record.insertedCount} transactions it added. Transactions Rose already had stay. You can import the file again later.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Undo import',
          style: 'destructive',
          onPress: () =>
            undo.mutate(record.id, {
              onError: (error) => Alert.alert('Could not undo the import', error.message),
            }),
        },
      ]
    )
  }

  if (isLoading) return <Loading title='Loading imports' />

  return (
    <FlatList
      data={imports}
      style={styles.container}
      keyExtractor={(record) => String(record.id)}
      contentContainerStyle={styles.list}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text
            variant='pMd'
            color='muted'
          >
            No statements imported yet.
          </Text>
        </View>
      }
      renderItem={({ item }) => (
        <StatementImportHistoryItem
          record={item}
          isUndoing={undo.isPending && undo.variables === item.id}
          onUndo={() => confirmUndo(item)}
        />
      )}
    />
  )
}
