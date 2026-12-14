import { SettingsItem } from '@/components/settings-item/settings-item'
import { Text } from '@/components/ui/text/text'
import { Pressable, View } from 'react-native'
import { styles } from './statement-template-choice.styles'

export interface StatementTemplateOption {
  id: string
  name: string
  bank: string | null
}

interface StatementTemplateChoiceProps {
  templates: StatementTemplateOption[]
  onChoose: (templateId: string) => void
}

/** Several templates fit the file: the user says which one it is. */
export function StatementTemplateChoice({ templates, onChoose }: StatementTemplateChoiceProps) {
  return (
    <View style={styles.container}>
      <Text variant='h4'>Which statement is this?</Text>
      <Text
        variant='pMd'
        color='muted'
      >
        More than one template fits this file. Pick the one for this account.
      </Text>
      {templates.map((template) => (
        <Pressable
          key={template.id}
          accessibilityRole='button'
          onPress={() => onChoose(template.id)}
        >
          <SettingsItem
            header={template.name}
            subHeader={template.bank ?? 'Your template'}
          />
        </Pressable>
      ))}
    </View>
  )
}
