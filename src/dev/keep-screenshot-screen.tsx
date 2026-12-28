// Dev only: see keep-screenshot.ts.
import { getDrizzleDb } from '@/services/database/db'
import { removeScreenshot } from '@/services/screenshots/screenshots'
import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { useCallback, useEffect, useState } from 'react'
import { Image, ScrollView } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import {
  damage,
  keepImage,
  leaveOtherImages,
  lookAtKept,
  readWithOtherSecret,
  takeBack,
  type KeptLook,
} from './keep-screenshot'
import { pickAnd } from './pick-image'

/** Stores a picked image with an expense, reads it back, and removes it (.maestro/screens/screenshot-*.yaml). */
export function KeepScreenshotScreen({ expenseId }: { expenseId: number }) {
  const [look, setLook] = useState<KeptLook | null>(null)
  const [told, setTold] = useState('')
  const [shown, setShown] = useState('')

  /** Shows what is kept once the work is done, and what the work says of itself. */
  const showAfter = useCallback(
    (work: Promise<string>) => {
      work
        .then(async (done) => {
          setLook(await lookAtKept(expenseId))
          setTold(done)
        })
        .catch((error: Error) => setTold(`Problem: ${error.message}`))
    },
    [expenseId]
  )

  useEffect(() => showAfter(Promise.resolve('Read')), [showAfter])

  function start(work: () => Promise<string>) {
    setLook(null)
    setTold('')
    setShown('')
    showAfter(work())
  }

  async function keepPicked() {
    const kept = await pickAnd((uri) => keepImage(expenseId, uri))
    if (!kept) return 'Nothing picked'
    return kept.isKept ? `Went in: ${kept.wentIn}` : 'It has one already'
  }

  const buttons = {
    look: ['Look again', async () => 'Read'],
    choose: ['Keep an image', keepPicked],
    remove: ['Remove the screenshot', () => removeScreenshot(getDrizzleDb(), expenseId).then(() => 'Removed')],
    'one-byte': ['Change one byte', () => damage(expenseId, 'one-byte').then(() => 'Changed')],
    'cut-short': ['Cut the file short', () => damage(expenseId, 'cut-short').then(() => 'Cut short')],
    'lose-file': ['Lose the file', () => damage(expenseId, 'gone').then(() => 'Lost')],
    'other-secret': ['Read with another secret', () => readWithOtherSecret(expenseId)],
    'take-back': ['Delete the expense for good', () => takeBack(expenseId).then(() => 'Taken back')],
    'leave-others': ['Leave other images', () => pickAnd(leaveOtherImages).then(() => 'Left')],
  } satisfies Record<string, [string, () => Promise<string>]>

  const { screenshot, cameOut, kilobytes } = look ?? {}
  return (
    <ScrollView
      style={styles.ground}
      contentContainerStyle={styles.content}
    >
      {Object.entries(buttons).map(([name, [label, work]]) => (
        <Button
          key={name}
          testID={`keep-screenshot-${name}`}
          label={label}
          kind='secondary'
          onPress={() => start(work)}
        />
      ))}
      <Text testID='keep-screenshot-told'>{told}</Text>
      {look ? <Text testID='keep-screenshot-files'>{`Files: ${look.files}, copies: ${look.copies}`}</Text> : null}
      {look && !screenshot ? <Text testID='keep-screenshot-kept'>No screenshot</Text> : null}
      {screenshot ? (
        <>
          <Text testID='keep-screenshot-kept'>
            {`${screenshot.image.width} x ${screenshot.image.height}, ${kilobytes} KB`}
          </Text>
          <Text testID='keep-screenshot-came-out'>{`Came out: ${cameOut}`}</Text>
          <Text testID='keep-screenshot-merchant'>{screenshot.reading.merchant ?? 'No merchant'}</Text>
          <Text testID='keep-screenshot-shown'>{shown}</Text>
          <Image
            source={{ uri: screenshot.image.uri }}
            onLoad={({ nativeEvent: { source } }) => setShown(`Shown ${source.width} x ${source.height}`)}
            onError={({ nativeEvent: { error } }) => setShown(`Not shown: ${error}`)}
            resizeMode='contain'
            style={styles.image}
          />
        </>
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  ground: {
    flex: 1,
    backgroundColor: theme.colors.bgScreen,
  },
  content: {
    gap: theme.spacing.sm,
    paddingTop: rt.insets.top + theme.spacing.md,
    paddingBottom: rt.insets.bottom + theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },
  image: {
    height: 160,
  },
}))
