import { Button } from '@/components/ui/button/button'
import { Card } from '@/components/ui/card/card'
import { Text } from '@/components/ui/text/text'
import { CircleCheck } from 'lucide-react-native'
import { View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'
import { styles } from './statement-import-done.styles'

interface StatementImportDoneProps {
  added: number
  alreadyInRose: number
  /** Possible duplicates the user marked as different, added. Counted in `added` too. */
  separated: number
  /** "March 2026": the month the link opens. Null hides the link. */
  monthLabel: string | null
  onOpenMonth: () => void
  onClose: () => void
}

export function StatementImportDone({
  added,
  alreadyInRose,
  separated,
  monthLabel,
  onOpenMonth,
  onClose,
}: StatementImportDoneProps) {
  const { theme } = useUnistyles()

  return (
    <View style={styles.container}>
      <CircleCheck
        size={48}
        color={theme.legacy.colors.primary}
      />
      <Text variant='h4'>{added === 0 ? 'Nothing new' : 'Statement imported'}</Text>
      <Card style={styles.card}>
        <View style={styles.row}>
          <Text variant='pMd'>Added</Text>
          <Text
            variant='aMdBold'
            testID='done-added'
          >
            {added}
          </Text>
        </View>
        <View style={styles.row}>
          <Text variant='pMd'>Already in Rose</Text>
          <Text
            variant='aMdBold'
            testID='done-existing'
          >
            {alreadyInRose}
          </Text>
        </View>
        {separated > 0 && (
          <Text
            variant='pSm'
            color='muted'
          >
            {separated} you marked as different {separated === 1 ? 'was' : 'were'} added as new.
          </Text>
        )}
      </Card>
      {monthLabel && (
        <Button
          title={`See ${monthLabel}`}
          onPress={onOpenMonth}
          containerStyle={styles.button}
        />
      )}
      <Button
        title='Done'
        type='outline'
        onPress={onClose}
        containerStyle={styles.button}
      />
    </View>
  )
}
