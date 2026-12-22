import { Text } from '@/ui/atoms/text/text'
import type { ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import { styles } from './story-layout.styles'

// Layout for stories that show many variants at once. Gallery-only: never import it from app code.

interface StoryScrollProps {
  children: ReactNode
}

/** A scrolling column of sections. No scroll bar: it fades out, so a screenshot may or may not catch it. */
export function StoryScroll({ children }: StoryScrollProps) {
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      // As in the screens: a button under a focused field takes the first tap.
      keyboardShouldPersistTaps='handled'
    >
      {children}
    </ScrollView>
  )
}

interface StorySectionProps {
  /** Names the variant shown, in the label style. */
  title: string
  children: ReactNode
}

/** A labelled group of examples. */
export function StorySection({ title, children }: StorySectionProps) {
  return (
    <View style={styles.section}>
      <Text
        variant='label'
        tone='subtle'
      >
        {title}
      </Text>
      {children}
    </View>
  )
}

interface StoryRowProps {
  children: ReactNode
}

/** Examples side by side, wrapping onto the next line. */
export function StoryRow({ children }: StoryRowProps) {
  return <View style={styles.row}>{children}</View>
}
