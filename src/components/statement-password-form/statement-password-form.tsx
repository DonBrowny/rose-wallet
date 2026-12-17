import { Button } from '@/components/ui/button/button'
import { Input } from '@/components/ui/input/input'
import { Text } from '@/components/ui/text/text'
import { Lock } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'
import { styles } from './statement-password-form.styles'

interface StatementPasswordFormProps {
  fileName: string
  wrongPassword: boolean
  onSubmit: (password: string) => void
  onCancel: () => void
}

/** Asks for a protected statement's password. The password is only passed on, never kept. */
export function StatementPasswordForm({ fileName, wrongPassword, onSubmit, onCancel }: StatementPasswordFormProps) {
  const { theme } = useUnistyles()
  const [password, setPassword] = useState('')

  function submit() {
    if (password) onSubmit(password)
  }

  return (
    <View style={styles.container}>
      <Text variant='h4'>Password needed</Text>
      <Text
        variant='pMd'
        color='muted'
      >
        {fileName} is password-protected. Rose uses the password only to open the file and does not keep it.
      </Text>
      <Input
        testID='statement-password'
        label='Password'
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={submit}
        secureTextEntry
        autoFocus
        autoCapitalize='none'
        autoCorrect={false}
        errorMessage={wrongPassword ? 'That password is not correct.' : undefined}
        leftContent={
          <Lock
            size={16}
            color={theme.legacy.colors.primary}
          />
        }
      />
      <View style={styles.buttons}>
        <Button
          title='Cancel'
          type='outline'
          onPress={onCancel}
          containerStyle={styles.button}
        />
        <Button
          title='Open'
          onPress={submit}
          disabled={!password}
          containerStyle={styles.button}
        />
      </View>
    </View>
  )
}
