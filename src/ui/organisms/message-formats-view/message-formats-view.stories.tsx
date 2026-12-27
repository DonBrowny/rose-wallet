import { FORMATS, LAST_SCANNED, LONG, NOW } from '@/gallery/sample-formats'
import type { FormatFilter } from '@/utils/message-format/format-filter'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { MessageFormatsView } from './message-formats-view'

const noop = () => {}

const meta = {
  title: 'Organisms/MessageFormatsView',
  component: MessageFormatsView,
  args: {
    formats: FORMATS,
    now: NOW,
    filter: 'all',
    lastScannedAt: LAST_SCANNED,
    onFilter: noop,
    onBack: noop,
    onRescan: noop,
    onRetry: noop,
    onAllowSms: noop,
    onOpen: noop,
  },
  parameters: { controls: { include: ['filter', 'scanning', 'failed', 'smsOff'] } },
  // A fixed size: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='message-formats-frame'
        style={{ height: 700 }}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof MessageFormatsView>

export default meta

type Story = StoryObj<typeof meta>

/** The filters work here. */
export const Playground: Story = {
  render: function Filtered(args) {
    const [filter, setFilter] = useState<FormatFilter>(args.filter)
    return (
      <MessageFormatsView
        {...args}
        filter={filter}
        onFilter={setFilter}
      />
    )
  },
}

/** Every format (16). */
export const All: Story = {}

/** The formats to review. */
export const NeedsReview: Story = { args: { filter: 'needsReview' } }

/** The formats in use, with their templates. */
export const InUse: Story = { args: { filter: 'inUse' } }

/** The ignored formats. */
export const Ignored: Story = { args: { filter: 'ignored' } }

/** A filter with nothing under it. */
export const NoneInFilter: Story = {
  args: { formats: FORMATS.filter(({ status }) => status !== 'rejected'), filter: 'ignored' },
}

/** A rescan: the list stays, the button waits. */
export const Rescanning: Story = { args: { scanning: true } }

/** SMS access was taken away after a scan: the formats stay. */
export const SmsOff: Story = { args: { smsOff: true } }

/** No SMS access, and nothing scanned yet. */
export const SmsOffEmpty: Story = { args: { formats: [], lastScannedAt: undefined, smsOff: true } }

/** Opened for the first time: it reads nothing until Scan SMS (#207). */
export const NotScanned: Story = { args: { formats: [], lastScannedAt: undefined } }

/** Formats from before an update, and no scan since. */
export const NotScannedWithFormats: Story = { args: { lastScannedAt: undefined } }

/** The first scan. */
export const FirstScan: Story = { args: { formats: [], lastScannedAt: undefined, scanning: true } }

/** The formats load. */
export const Loading: Story = { args: { formats: undefined } }

/** A scan that found nothing. */
export const Empty: Story = { args: { formats: [] } }

/** The formats could not be loaded, or the first scan failed. */
export const Failed: Story = { args: { formats: undefined, failed: true } }

const TOUR = { onNext: noop, onEnd: noop }

/** 63-Tour-formats: the tip at the first format. */
export const Tour: Story = { args: { tour: TOUR } }

/** The tour with no formats yet: the tip waits for one. */
export const TourEmpty: Story = { args: { formats: [], tour: TOUR } }

const narrow: Story['decorators'] = [
  (Story) => (
    <View style={{ flex: 1, width: 360 }}>
      <Story />
    </View>
  ),
]

/** 360 dp wide, with a long first message. */
export const TourNarrow: Story = { args: { formats: [LONG, ...FORMATS], tour: TOUR }, decorators: narrow }

/** 360 dp wide: the filters scroll sideways; a long sender, merchant and web address, and a large count. */
export const Narrow: Story = { args: { formats: [LONG, ...FORMATS], filter: 'inUse' }, decorators: narrow }
