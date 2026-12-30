// Dev only: see receipt-files.ts.
import { chooseFiles } from '@/services/receipts/choose-files'
import { ReceiptFileError } from '@/services/receipts/receipt-file-error'
import { listReceiptCopies } from '@/services/receipts/receipt-copies'
import { hasCamera, takePhoto, takeWaitingPhoto } from '@/services/receipts/take-photo'
import type { IncomingFile } from '@/types/receipt-file'
import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { useState } from 'react'
import { ScrollView } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { lookAt, OWN_ADDRESS } from './receipt-files'

/** What came last, for the screen of a new window: Android can make Rose's window again behind the camera. */
const last = { told: '', looks: [] as string[] }

interface ReceiptFilesScreenProps {
  /** In bytes, in place of the app's own limit. */
  limit?: number
  /** How many files still fit. */
  room?: number
}

/**
 * Takes a photo and chooses files, and shows what came in. It leaves the copies, as an app that is ended before it stores
 * them does (.maestro/screens/receipt-*.yaml).
 */
export function ReceiptFilesScreen({ limit, room = 5 }: ReceiptFilesScreenProps) {
  const [told, setTold] = useState(last.told)
  const [looks, setLooks] = useState(last.looks)
  const [waiting, setWaiting] = useState<IncomingFile[]>([])
  const [copies, setCopies] = useState(() => listReceiptCopies().length)

  function show(looks: string[], told = '') {
    Object.assign(last, { told, looks })
    setLooks(looks)
    setTold(told)
  }

  async function look(files: IncomingFile[]) {
    const seen: string[] = []
    for (const file of files) seen.push(await lookAt(file, limit))
    show(seen)
    setCopies(listReceiptCopies().length)
  }

  async function choose() {
    const { files, leftOut } = await chooseFiles(room)
    setWaiting(files)
    return { files, told: `Chosen ${files.length}, left out ${leftOut}` }
  }

  async function lookAtPhoto(photo: IncomingFile | null) {
    await look(photo ? [photo] : [])
    return photo ? 'A photo' : 'No photo'
  }

  const buttons = {
    photo: ['Take a photo', async () => lookAtPhoto(await takePhoto())],
    'waiting-photo': ['Look for a photo that waits', async () => lookAtPhoto(await takeWaitingPhoto())],
    choose: [
      'Choose files',
      async () => {
        const chosen = await choose()
        await look(chosen.files)
        return chosen.told
      },
    ],
    'choose-only': ['Choose files, look later', async () => (await choose()).told],
    look: ['Look at what was chosen', () => look(waiting).then(() => 'Looked')],
    'own-address': ['An address of Rose’s own', () => look([{ uri: OWN_ADDRESS }]).then(() => 'Looked')],
  } satisfies Record<string, [string, () => Promise<string>]>

  function start(work: () => Promise<string>) {
    show([])
    work().then(
      (done) => show(last.looks, done),
      (error: Error) => show([], error instanceof ReceiptFileError ? error.code : `Problem: ${error.message}`)
    )
  }

  return (
    <ScrollView
      style={styles.ground}
      contentContainerStyle={styles.content}
    >
      {Object.entries(buttons).map(([name, [label, work]]) => (
        <Button
          key={name}
          testID={`receipt-files-${name}`}
          label={label}
          kind='secondary'
          onPress={() => start(work)}
        />
      ))}
      <Text testID='receipt-files-camera'>{hasCamera() ? 'It has a camera' : 'It has no camera'}</Text>
      <Text testID='receipt-files-copies'>{`Copies: ${copies}`}</Text>
      <Text testID='receipt-files-told'>{told}</Text>
      {looks.map((seen, index) => (
        <Text
          key={index}
          testID={`receipt-files-look-${index}`}
        >
          {seen}
        </Text>
      ))}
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
}))
