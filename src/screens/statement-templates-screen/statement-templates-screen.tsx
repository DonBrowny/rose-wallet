import { Loading } from '@/components/loading/loading'
import { Button } from '@/components/ui/button/button'
import { Card } from '@/components/ui/card/card'
import { Text } from '@/components/ui/text/text'
import { useDeleteStatementTemplate, useStatementTemplates } from '@/hooks/use-statement-templates'
import type { UserStatementTemplate } from '@/services/statement-import/statement-templates'
import { router } from 'expo-router'
import { Alert, ScrollView, View } from 'react-native'
import { styles } from './statement-templates-screen.styles'

/** Build or edit a template from a picked file, on the import screen. */
function openBuilder(templateId: string | null) {
  router.push({ pathname: '/(shared)/import-statement', params: { template: templateId ?? 'new' } })
}

/** Statement templates: the user's own, which can be edited and deleted, and the read-only defaults. */
export function StatementTemplatesScreen() {
  const { data, isLoading } = useStatementTemplates()
  const remove = useDeleteStatementTemplate()

  function confirmDelete(entry: UserStatementTemplate) {
    Alert.alert(
      'Delete this template?',
      `Rose stops recognising statements with "${entry.template.name}". Transactions already imported with it stay.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            remove.mutate(entry.rowId, {
              onError: (error) => Alert.alert('Could not delete the template', error.message),
            }),
        },
      ]
    )
  }

  if (isLoading || !data) return <Loading title='Loading templates' />

  const defaultNames = new Map(data.defaults.map((entry) => [entry.template.id, entry.template.name]))

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      <Text
        variant='pMd'
        color='muted'
      >
        A template tells Rose how a bank lays out its statement. Make one from any statement Rose doesn&apos;t
        recognise.
      </Text>
      <Button
        title='New template'
        onPress={() => openBuilder(null)}
      />

      <Text variant='h5'>Your templates</Text>
      {data.user.length === 0 && (
        <Text
          variant='pSm'
          color='muted'
        >
          None yet.
        </Text>
      )}
      {data.user.map((entry) => {
        const copyOf = entry.template.copyOf ? defaultNames.get(entry.template.copyOf) : undefined
        return (
          <Card
            key={entry.rowId}
            style={styles.card}
            testID={`user-template-${entry.rowId}`}
          >
            <Text
              variant='pMdBold'
              numberOfLines={1}
            >
              {entry.template.name}
            </Text>
            <Text
              variant='pSm'
              color='muted'
            >
              {entry.template.bank}
              {copyOf ? ` · replaces the built-in ${copyOf}` : ''}
            </Text>
            <View style={styles.buttons}>
              <Button
                title='Edit'
                type='outline'
                containerStyle={styles.button}
                onPress={() => openBuilder(entry.template.id)}
              />
              <Button
                title='Delete'
                type='outline'
                isLoading={remove.isPending && remove.variables === entry.rowId}
                containerStyle={styles.button}
                onPress={() => confirmDelete(entry)}
              />
            </View>
          </Card>
        )
      })}

      <Text variant='h5'>Built in</Text>
      <Text
        variant='pSm'
        color='muted'
      >
        Editing a built-in template saves your own copy, which Rose uses instead. The built-in one stays as it is.
      </Text>
      {data.defaults.map((entry) => (
        <Card
          key={entry.template.id}
          style={styles.card}
          testID={`default-template-${entry.template.id}`}
        >
          <Text
            variant='pMdBold'
            numberOfLines={1}
          >
            {entry.template.name}
          </Text>
          <Text
            variant='pSm'
            color='muted'
          >
            {entry.replacedBy ? `Replaced by your copy, ${entry.replacedBy.template.name}` : entry.template.bank}
          </Text>
          {!entry.replacedBy && (
            <Button
              title='Edit a copy'
              type='outline'
              onPress={() => openBuilder(entry.template.id)}
            />
          )}
        </Card>
      ))}
    </ScrollView>
  )
}
