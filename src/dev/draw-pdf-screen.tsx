// Dev only: see draw-pdf.ts.
import { closePdf, drawPage, pageAddress, sharpWidth } from '@/services/pdf/pdf-pages'
import { listReceiptCopies } from '@/services/receipts/receipt-copies'
import type { DrawnPage } from '@/types/pdf'
import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import { useState } from 'react'
import { Image, ScrollView, useWindowDimensions, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import {
  closeWhileDrawing,
  drawAll,
  drawMarked,
  drawTwoAtOnce,
  errorCode,
  openPicked,
  pageMark,
  type PickedPdf,
} from './draw-pdf'

interface FirstPage {
  marked: DrawnPage
  /** The size of the same page as the app will show it. */
  sharp: string
}

/** Opens a picked PDF, draws its first page, and tries what else can happen to it (.maestro/screens/draw-pdf*.yaml). */
export function DrawPdfScreen() {
  const [opened, setOpened] = useState<PickedPdf | null>(null)
  const [first, setFirst] = useState<FirstPage | null>(null)
  const [told, setTold] = useState('')
  const [copies, setCopies] = useState(() => listReceiptCopies().length)
  const width = sharpWidth(useWindowDimensions().width)

  /** Shows what the work says of itself once it is done, or the name of its error, and counts the copies again. */
  async function start(work: () => Promise<string>) {
    setTold('')
    try {
      setTold(await work().catch(errorCode))
    } catch (error) {
      setTold(`Problem: ${(error as Error).message}`)
    }
    setCopies(listReceiptCopies().length)
  }

  async function choose() {
    if (opened) await closePdf(opened.pdf.id)
    setOpened(null)
    setFirst(null)
    const picked = await openPicked()
    if (!picked) return 'Nothing picked'
    setOpened(picked)
    const marked = await drawMarked(picked.pdf)
    const sharp = await drawPage(picked.pdf.id, 0, width)
    setFirst({ marked, sharp: `${sharp.width} x ${sharp.height}` })
    return 'Opened'
  }

  const buttons: Record<string, [label: string, work: () => Promise<string>]> = opened
    ? {
        two: ['Ask for two pages at once', () => drawTwoAtOnce(opened.pdf)],
        all: ['Draw every page', async () => `Drew ${await drawAll(opened.pdf, width)} pages`],
        'no-page': [
          'Ask for a page after the last',
          async () => `Drew ${(await drawPage(opened.pdf.id, opened.pdf.pages.length, width)).width}`,
        ],
        'close-drawing': ['Close it while it draws', () => closeWhileDrawing(opened.pdf, width)],
        close: ['Close it', () => closePdf(opened.pdf.id).then(() => 'Closed')],
      }
    : {}

  return (
    <ScrollView
      style={styles.ground}
      contentContainerStyle={styles.content}
      testID='draw-pdf'
    >
      <Button
        label='Choose a file'
        onPress={() => start(choose)}
        testID='draw-pdf-choose'
      />
      <Text testID='draw-pdf-copies'>{`Copies left: ${copies}`}</Text>
      <Text testID='draw-pdf-told'>{told}</Text>
      {opened && (
        <Text testID='draw-pdf-pages'>
          {`${opened.pdf.pages.length} pages, the first ${opened.pdf.pages[0].width} x ${opened.pdf.pages[0].height}`}
        </Text>
      )}
      {opened && <Text testID='draw-pdf-ms'>{`Opened in ${opened.ms} ms`}</Text>}
      {first && (
        <View>
          <Text testID='draw-pdf-mark'>{pageMark(first.marked.jpeg)}</Text>
          <Text testID='draw-pdf-sharp'>{first.sharp}</Text>
        </View>
      )}
      {Object.entries(buttons).map(([name, [label, work]]) => (
        <Button
          key={name}
          label={label}
          kind='secondary'
          onPress={() => start(work)}
          testID={`draw-pdf-${name}`}
        />
      ))}
      {first && (
        <Image
          source={{ uri: pageAddress(first.marked) }}
          style={styles.page(first.marked.width / first.marked.height)}
          accessibilityLabel='The first page'
          testID='draw-pdf-picture'
        />
      )}
    </ScrollView>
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
  page: (proportions: number) => ({
    width: '100%',
    aspectRatio: proportions,
  }),
}))
