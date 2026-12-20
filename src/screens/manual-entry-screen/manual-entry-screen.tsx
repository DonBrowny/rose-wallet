import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { Pencil } from 'lucide-react-native'
import { View } from 'react-native'
import { styles } from './manual-entry-screen.styles'

/** A placeholder, so that the links to it already work. #109 builds the screen (11-Manual-entry). */
export function ManualEntryScreen() {
  return (
    <View style={styles.container}>
      <EmptyState
        icon={Pencil}
        title='Coming soon'
        text='Soon you can type an expense in here.'
      />
    </View>
  )
}
