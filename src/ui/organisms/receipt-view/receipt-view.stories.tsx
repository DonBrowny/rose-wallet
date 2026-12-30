import {
  FIVE_RECEIPTS,
  FRONT,
  INVOICE,
  LONG_BILL,
  MANUAL_40,
  THREE_RECEIPTS,
  WARRANTY,
  WIDE_TICKET,
  WIDE_TICKETS,
} from '@/gallery/sample-receipts'
import { screenFrame } from '@/gallery/story-layout.styles'
import type { ReceiptPaper } from '@/types/receipt'
import { Text } from '@/ui/atoms/text/text'
import { ConfirmCard } from '@/ui/organisms/confirm-dialog/confirm-dialog'
import { removeReceiptQuestion } from '@/utils/receipt/receipt-words'
import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ReceiptView } from './receipt-view'

const noop = () => {}

/** A phone 360 dp wide, and a small one, 360 by 640. */
const narrow: Decorator = (Story) => (
  <View style={storyStyles.narrow}>
    <Story />
  </View>
)
const small: Decorator = (Story) => (
  <View style={storyStyles.small}>
    <Story />
  </View>
)

const meta = {
  title: 'Organisms/ReceiptView',
  component: ReceiptView,
  args: {
    receipts: THREE_RECEIPTS,
    shownId: FRONT.receipt.id,
    paper: FRONT.paper,
    amount: 5539,
    onBack: noop,
    onShow: noop,
    onRetry: noop,
    onShare: noop,
    onRemove: noop,
    onCancelRemove: noop,
    onConfirmRemove: noop,
  },
  // Storybook's full-screen button would lie over Share.
  parameters: { controls: { include: ['isPreparingShare', 'confirmingRemove'] }, hideFullScreenButton: true },
  decorators: [
    (Story) => (
      <View
        testID='receipt-frame'
        style={storyStyles.frame}
      >
        <View style={storyStyles.withoutInsets}>
          <Story />
        </View>
      </View>
    ),
  ],
} satisfies Meta<typeof ReceiptView>

export default meta

type Story = StoryObj<typeof meta>

const PAPERS = [FRONT, INVOICE, WARRANTY, WIDE_TICKETS, LONG_BILL]
/** How long a page takes to be drawn here. */
const DRAWING_MS = 150

/**
 * As in the app: a page is drawn when it comes into view, the bin asks and takes the receipt away, and Share takes a
 * second. The last receipt taken away leaves the expense's page.
 */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [papers, setPapers] = useState(PAPERS)
    const [at, setAt] = useState(0)
    const [drawn, setDrawn] = useState<Record<string, true>>({})
    const [confirming, setConfirming] = useState(false)
    const [isPreparing, setPreparing] = useState(false)
    const asked = useRef(new Set<string>())
    if (papers.length === 0) return <Text>No receipt left</Text>

    const { receipt, paper } = papers[at]
    const pages = paper.status === 'ready' ? paper.pages : []
    const shown: ReceiptPaper = {
      status: 'ready',
      pages: pages.map(({ uri, ...page }, index) => (drawn[`${receipt.id}-${index}`] ? { ...page, uri } : page)),
    }

    function draw(first: number, last: number) {
      for (let index = first; index <= Math.min(last + 1, pages.length - 1); index += 1) {
        const key = `${receipt.id}-${index}`
        if (asked.current.has(key)) continue
        asked.current.add(key)
        setTimeout(() => setDrawn((before) => ({ ...before, [key]: true })), DRAWING_MS)
      }
    }

    return (
      <ReceiptView
        {...args}
        receipts={papers.map((one) => one.receipt)}
        shownId={receipt.id}
        paper={shown}
        onShow={(id) => setAt(papers.findIndex((one) => one.receipt.id === id))}
        onPagesInView={({ first, last }) => draw(first, last)}
        isPreparingShare={isPreparing}
        onShare={() => {
          setPreparing(true)
          setTimeout(() => setPreparing(false), 1000)
        }}
        confirmingRemove={confirming}
        onRemove={() => setConfirming(true)}
        onCancelRemove={() => setConfirming(false)}
        onConfirmRemove={() => {
          setConfirming(false)
          setPapers(papers.filter((_, index) => index !== at))
          setAt(0)
        }}
      />
    )
  },
}

/** 92. */
export const Photo: Story = {}

/** 93: as after a double tap and a drag. */
export const Zoomed: Story = { args: { startPlace: { scale: 2.1, x: -145, y: -310 } } }

/** 94: the line names the page that fills most of the table. */
export const Pdf: Story = {
  args: { shownId: INVOICE.receipt.id, paper: INVOICE.paper, startPlace: { scale: 1, x: 0, y: -156 } },
}

/** The second page is not drawn yet. */
export const PageToDraw: Story = {
  args: {
    ...Pdf.args,
    paper: {
      status: 'ready',
      pages: [
        { width: 210, height: 297, uri: INVOICE.paper.status === 'ready' ? INVOICE.paper.pages[0].uri : undefined },
        { width: 210, height: 297 },
      ],
    },
  },
}

/** The only receipt of an expense: no number, and no small pictures. */
export const OnlyOne: Story = { args: { receipts: [FRONT.receipt] } }

/** Its file is being read. */
export const Loading: Story = { args: { shownId: INVOICE.receipt.id, paper: { status: 'loading' } } }

/** Its file can't be read this time: Share is off, the bin works. */
export const Failed: Story = { args: { paper: { status: 'failed' } } }

/** The copy to share is being made. */
export const Preparing: Story = { args: { isPreparingShare: true } }

/** The end of a paper six times as high as it is wide. */
export const LongPaper: Story = {
  args: {
    receipts: [LONG_BILL.receipt, FRONT.receipt],
    shownId: LONG_BILL.receipt.id,
    paper: LONG_BILL.paper,
    startPlace: { scale: 1, x: 0, y: -9999 },
  },
}

/** The whole of a file, in the address itself: how the app gives a receipt that it has decrypted. */
async function asDecrypted(uri: string): Promise<string> {
  const file = await (await fetch(uri)).blob()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

/**
 * The small print of a long paper, zoomed in, on an image that comes as the app's own do. Android makes such an image
 * smaller than it is unless it is told not to, and not one that Metro serves: the other stories don't show that.
 */
export const FinePrint: Story = {
  args: { ...LongPaper.args, startPlace: { scale: 2.5, x: 0, y: -2400 } },
  render: function FinePrintStory(args) {
    const [paper, setPaper] = useState<ReceiptPaper>({ status: 'loading' })
    useEffect(() => {
      if (LONG_BILL.paper.status !== 'ready') return
      const [page] = LONG_BILL.paper.pages
      asDecrypted(page.uri ?? '').then(
        (uri) => setPaper({ status: 'ready', pages: [{ ...page, uri }] }),
        () => setPaper({ status: 'failed' })
      )
    }, [])
    return (
      <ReceiptView
        {...args}
        paper={paper}
      />
    )
  },
}

/** A paper three times as wide as it is high lies in the middle of the table. */
export const WidePaper: Story = {
  args: { receipts: [FRONT.receipt, WIDE_TICKET.receipt], shownId: WIDE_TICKET.receipt.id, paper: WIDE_TICKET.paper },
}

/** A PDF whose two pages are on the table together. */
export const PagesTogether: Story = {
  args: { receipts: [WIDE_TICKETS.receipt], shownId: WIDE_TICKETS.receipt.id, paper: WIDE_TICKETS.paper },
}

/** Page 38 of 40, zoomed in, and five receipts on a phone 360 dp wide. */
export const FortyPagesNarrow: Story = {
  args: {
    receipts: FIVE_RECEIPTS,
    shownId: MANUAL_40.receipt.id,
    paper: MANUAL_40.paper,
    amount: 111111.5,
    startPlace: { scale: 1.5, x: -60, y: -28900 },
  },
  decorators: [narrow],
}

/** A small phone, 360 by 640 dp. */
export const Small: Story = { args: { receipts: FIVE_RECEIPTS }, decorators: [small] }

/** The bin asks first (95). */
export const Removing: Story = {
  args: { shownId: WARRANTY.receipt.id, paper: WARRANTY.paper, confirmingRemove: true },
}

/** The question without its layer, which would hide the story from Maestro, as on a phone 360 dp wide. */
export const RemoveQuestion: Story = {
  render: ({ amount }) => (
    <View
      testID='receipt-question'
      style={storyStyles.question}
    >
      <ConfirmCard
        {...removeReceiptQuestion(amount)}
        onClose={noop}
        onConfirm={noop}
      />
    </View>
  ),
  decorators: [],
}

const storyStyles = StyleSheet.create((theme, rt) => ({
  // The whole screen at the phone's width: over the canvas's padding, with the view's insets cut off (the gallery is
  // already below the status bar). A fixed height: the room Storybook leaves can change.
  frame: {
    height: screenFrame(750, rt.screen.height),
    margin: -16,
    overflow: 'hidden',
  },
  withoutInsets: {
    flex: 1,
    marginTop: -rt.insets.top,
    marginBottom: -rt.insets.bottom,
  },
  narrow: {
    flex: 1,
    width: 360,
  },
  small: {
    width: 360,
    height: 640 + rt.insets.bottom,
  },
  // 24 from the sides, as ModalLayer, and below the room that is cut off.
  question: {
    width: 360,
    marginTop: rt.insets.top,
    padding: theme.spacing.xl,
  },
}))
