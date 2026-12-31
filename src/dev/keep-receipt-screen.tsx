// Dev only: see keep-receipt.ts.
import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { useCallback, useEffect, useState } from 'react'
import { Image, ScrollView, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import {
  chooseAndKeep,
  damageLast,
  keepTwoAtOnce,
  leavePlainCopies,
  lookAtReceipts,
  openLast,
  openWithOtherSecret,
  removeFirst,
  shareLast,
  takeBackWithReceipts,
  type ReceiptsLook,
} from './keep-receipt'

interface KeepReceiptScreenProps {
  expenseId: number
  /** In bytes, in place of the app's own limit. */
  limit?: number
}

/** Keeps chosen files with an expense, reads them back, and removes them (.maestro/screens/receipt-kept.yaml and others). */
export function KeepReceiptScreen({ expenseId, limit }: KeepReceiptScreenProps) {
  const [look, setLook] = useState<ReceiptsLook | null>(null)
  const [told, setTold] = useState('')
  const [whole, setWhole] = useState<string | null>(null)

  /** Shows what is kept once the work is done, and what the work says of itself. */
  const showAfter = useCallback(
    (work: Promise<string>) => {
      work
        .then(async (done) => {
          setLook(await lookAtReceipts(expenseId))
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
    setWhole(null)
    showAfter(work())
  }

  async function open() {
    const { told: said, uri } = await openLast(expenseId)
    setWhole(uri)
    return said
  }

  const buttons = {
    look: ['Look', async () => 'Read'],
    choose: ['Keep', () => chooseAndKeep(expenseId, limit)],
    twice: ['Two at once', () => keepTwoAtOnce(expenseId)],
    open: ['Open', open],
    share: ['Share', () => shareLast(expenseId)],
    remove: ['Remove first', () => removeFirst(expenseId).then(() => 'Removed')],
    'one-byte': ['One byte', () => damageLast(expenseId, 'one-byte').then(() => 'Changed')],
    'cut-short': ['Cut short', () => damageLast(expenseId, 'cut-short').then(() => 'Cut short')],
    'lose-file': ['Lose file', () => damageLast(expenseId, 'gone').then(() => 'Lost')],
    'lose-small': ['Lose small', () => damageLast(expenseId, 'no-preview').then(() => 'Lost')],
    'other-secret': ['Other secret', () => openWithOtherSecret(expenseId)],
    'take-back': ['Take back', () => takeBackWithReceipts(expenseId).then(() => 'Taken back')],
    'leave-copies': ['Leave copies', () => leavePlainCopies(expenseId).then(() => 'Left')],
  } satisfies Record<string, [string, () => Promise<string>]>

  return (
    <ScrollView
      style={styles.ground}
      contentContainerStyle={styles.content}
    >
      <View style={styles.buttons}>
        {Object.entries(buttons).map(([name, [label, work]]) => (
          <Button
            key={name}
            testID={`keep-receipt-${name}`}
            label={label}
            kind='secondary'
            size='sm'
            onPress={() => start(work)}
          />
        ))}
      </View>
      <Text testID='keep-receipt-told'>{told}</Text>
      {look ? <Text testID='keep-receipt-files'>{look.files}</Text> : null}
      {look ? <Text testID='keep-receipt-count'>{`Receipts: ${look.receipts.length}`}</Text> : null}
      {look?.receipts.map(({ id, line, image }, index) => (
        <View
          key={id}
          style={styles.receipt}
        >
          <LoadedImage
            testID={`keep-receipt-${index}-small`}
            uri={image?.uri ?? null}
          />
          <Text testID={`keep-receipt-${index}`}>{line}</Text>
        </View>
      ))}
      {whole ? (
        <LoadedImage
          testID='keep-receipt-whole'
          uri={whole}
        />
      ) : null}
    </ScrollView>
  )
}

/** Says whether Android could draw it. */
function LoadedImage({ uri, testID }: { uri: string | null; testID: string }) {
  const [said, setSaid] = useState('')
  return (
    <View>
      <Text testID={testID}>{uri === null ? 'None' : said}</Text>
      {uri === null ? null : (
        <Image
          source={{ uri }}
          onLoad={() => setSaid('Drawn')}
          onError={() => setSaid('Not drawn')}
          resizeMode='contain'
          style={styles.image}
        />
      )}
    </View>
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
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  receipt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  image: {
    width: 80,
    height: 60,
  },
}))
