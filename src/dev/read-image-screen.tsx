// Dev only: see read-image-file.ts.
import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import * as DocumentPicker from 'expo-document-picker'
import { File } from 'expo-file-system'
import { useCallback, useEffect, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { copiesLeft, leaveCopy, readImageFile, readImageOfRun, readingMark, type ImageReading } from './read-image-file'

async function pickAnd<T>(work: (uri: string) => Promise<T>): Promise<T | null> {
  // The copy is in the app's own storage, as a shared image will be.
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true })
  if (picked.canceled) return null
  const { uri } = picked.assets[0]
  try {
    return await work(uri)
  } finally {
    new File(uri).delete()
  }
}

/** Reads the image of a run (`?run=<run>`), or one picked here, and shows what was read. */
export function ReadImageScreen({ run }: { run?: string }) {
  const [reading, setReading] = useState<ImageReading | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [copies, setCopies] = useState(copiesLeft)

  const show = useCallback((work: Promise<ImageReading | null>) => {
    work.then(setReading, (error: Error) => setProblem(error.message))
  }, [])

  useEffect(() => {
    if (run) show(readImageOfRun(run))
  }, [run, show])

  function choose() {
    setReading(null)
    setProblem(null)
    show(pickAnd(readImageFile))
  }

  function chooseAndLeaveCopy() {
    pickAnd(leaveCopy).then(
      () => setCopies(copiesLeft()),
      (error: Error) => setProblem(error.message)
    )
  }

  return (
    <ScrollView
      style={styles.ground}
      contentContainerStyle={styles.content}
      testID='read-image'
    >
      <Button
        label='Choose an image'
        onPress={choose}
        testID='read-image-choose'
      />
      <Button
        label='Choose an image and leave its copy'
        kind='secondary'
        onPress={chooseAndLeaveCopy}
        testID='read-image-leave-copy'
      />
      <Text testID='read-image-copies'>{`Copies left: ${copies}`}</Text>
      {problem && <Text testID='read-image-problem'>{problem}</Text>}
      {reading && <Reading reading={reading} />}
    </ScrollView>
  )
}

function Reading({ reading: { image, error, copy } }: { reading: ImageReading }) {
  if (error) return <Text testID='read-image-error'>{error.code}</Text>
  if (!image) return null
  return (
    <View>
      <Text testID='read-image-size'>{`${image.width} x ${image.height}, ${image.lines.length} lines`}</Text>
      {copy && <Text testID='read-image-copy'>{`Copy ${copy.width} x ${copy.height}, ${copy.lines} lines`}</Text>}
      <Text testID='read-image-mark'>{readingMark(image)}</Text>
      {image.lines.map(({ text, box }) => (
        <Text key={`${box.x}-${box.y}-${text}`}>{text}</Text>
      ))}
    </View>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  ground: {
    flex: 1,
    backgroundColor: theme.colors.bgScreen,
  },
  content: {
    gap: theme.spacing.md,
    paddingTop: rt.insets.top + theme.spacing.md,
    paddingBottom: rt.insets.bottom + theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },
}))
