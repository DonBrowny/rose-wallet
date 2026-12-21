import type { MessageFormat } from '@/types/message-format'
import { Chip } from '@/ui/atoms/chip/chip'
import { IconButton } from '@/ui/atoms/icon-button/icon-button'
import { SkeletonBlock, SkeletonGroup } from '@/ui/atoms/skeleton-block/skeleton-block'
import { STATUS_LABELS } from '@/ui/atoms/status-pill/status-pill'
import { Text } from '@/ui/atoms/text/text'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { Banner } from '@/ui/molecules/banner/banner'
import { EmptyState, type EmptyStateProps } from '@/ui/molecules/empty-state/empty-state'
import { MessageFormatCard } from '@/ui/molecules/message-format-card/message-format-card'
import { ScanSummaryCard } from '@/ui/molecules/scan-summary-card/scan-summary-card'
import { formatScanTime } from '@/utils/message-format/format-dates'
import { filterFormats, FORMAT_FILTERS, type FormatFilter } from '@/utils/message-format/format-filter'
import { FlashList } from '@shopify/flash-list'
import { CircleAlert, MessageSquareOff, MessageSquareText, RefreshCw, RotateCw } from 'lucide-react-native'
import { ScrollView, View } from 'react-native'
import { RESCAN_ICON_SIZE, styles } from './message-formats-view.styles'

export interface MessageFormatsViewProps {
  /** Undefined while they load. */
  formats?: MessageFormat[]
  now: Date
  filter: FormatFilter
  onFilter: (filter: FormatFilter) => void
  /** Up to when messages were scanned. */
  lastScannedAt?: Date
  scanning?: boolean
  /** The formats could not be loaded, or the scan that should have found the first ones failed. */
  failed?: boolean
  /** Rose has no SMS access. */
  smsOff?: boolean
  onBack: () => void
  onRescan: () => void
  onRetry: () => void
  onAllowSms: () => void
  onOpen: (format: MessageFormat) => void
}

const FILTER_LABELS: Record<FormatFilter, string> = { all: 'All', ...STATUS_LABELS }

const NONE_IN_FILTER: Record<FormatFilter, string> = {
  all: '',
  needsReview: 'No formats to review.',
  inUse: 'No formats in use yet. Review one to start.',
  ignored: 'No ignored formats.',
}

/** The message formats Rose found (16): what was scanned, filters with their counts, and a card for each format. */
export function MessageFormatsView(props: MessageFormatsViewProps) {
  const { formats, scanning = false, failed = false, smsOff = false, onBack, onRescan } = props

  return (
    <View style={styles.container}>
      <AppBar
        title='Message formats'
        onBack={onBack}
        right={
          <IconButton
            testID='formats-rescan'
            icon={RefreshCw}
            iconSize={RESCAN_ICON_SIZE}
            color='textSubtle'
            accessibilityLabel='Rescan messages'
            disabled={scanning || !formats}
            onPress={onRescan}
            style={styles.rescan}
          />
        }
      />
      {formats?.length ? (
        <FormatList
          {...props}
          formats={formats}
        />
      ) : scanning ? (
        <LoadingCards label='Looking for formats in your messages' />
      ) : smsOff && formats ? (
        <State
          testID='formats-sms-off'
          icon={MessageSquareOff}
          title='SMS access is off'
          text='Rose finds formats by reading your bank messages on this phone. Allow SMS access to start.'
          actionLabel='Allow SMS access'
          onAction={props.onAllowSms}
        />
      ) : failed ? (
        <State
          testID='formats-error'
          icon={CircleAlert}
          title='Something went wrong'
          text='Rose couldn’t get your message formats. Your messages are safe on this phone. Try again, and if it keeps happening, restart the app.'
          actionLabel='Try again'
          actionIcon={RotateCw}
          onAction={props.onRetry}
        />
      ) : formats ? (
        <State
          testID='formats-empty'
          icon={MessageSquareText}
          title='No message formats yet'
          text='Rose found no bank messages with an amount. Scan again after a few arrive.'
          actionLabel='Scan again'
          actionIcon={RotateCw}
          onAction={onRescan}
        />
      ) : (
        <LoadingCards label='Loading your message formats' />
      )}
    </View>
  )
}

function State(props: EmptyStateProps) {
  return (
    <EmptyState
      {...props}
      style={styles.state}
    />
  )
}

function FormatList({
  formats,
  now,
  filter,
  onFilter,
  lastScannedAt,
  scanning,
  smsOff,
  onAllowSms,
  onOpen,
}: MessageFormatsViewProps & { formats: MessageFormat[] }) {
  return (
    <FlashList
      testID='formats-list'
      data={filterFormats(formats, filter)}
      keyExtractor={({ id }) => String(id)}
      renderItem={({ item, index }) => (
        <MessageFormatCard
          testID={`formats-card-${index}`}
          format={item}
          now={now}
          onPress={() => onOpen(item)}
        />
      )}
      extraData={now}
      // Formats a scan adds come first: by default the list would scroll past them to stay where it was.
      maintainVisibleContentPosition={{ disabled: true }}
      ItemSeparatorComponent={Gap}
      ListHeaderComponent={
        <>
          {smsOff ? (
            <Banner
              testID='formats-sms-banner'
              icon={MessageSquareOff}
              title='SMS access is off'
              text='New messages aren’t scanned until you allow it'
              actionLabel='Allow'
              onPress={onAllowSms}
              style={styles.banner}
            />
          ) : null}
          <ScanSummaryCard
            testID='formats-summary'
            messages={formats.reduce((total, { messages }) => total + messages, 0)}
            formats={formats.length}
            lastScanned={lastScannedAt && formatScanTime(lastScannedAt, now)}
            scanning={scanning}
            style={styles.summary}
          />
          <ScrollView
            testID='formats-filters'
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filters}
            contentContainerStyle={styles.filterRow}
          >
            {FORMAT_FILTERS.map((option) => (
              <Chip
                key={option}
                testID={`formats-filter-${option}`}
                size='filter'
                label={`${FILTER_LABELS[option]} ${filterFormats(formats, option).length}`}
                selected={option === filter}
                onPress={() => onFilter(option)}
              />
            ))}
          </ScrollView>
        </>
      }
      ListEmptyComponent={
        <Text
          variant='caption'
          tone='muted'
          align='center'
          style={styles.noneInFilter}
        >
          {NONE_IN_FILTER[filter]}
        </Text>
      }
      contentContainerStyle={styles.list}
      showsVerticalScrollIndicator={false}
    />
  )
}

function Gap() {
  return <View style={styles.gap} />
}

function LoadingCards({ label }: { label: string }) {
  return (
    <SkeletonGroup
      testID='formats-loading'
      accessibilityLabel={label}
      style={styles.loading}
    >
      <Text
        variant='caption'
        tone='muted'
      >
        {`${label}…`}
      </Text>
      {[108, 184, 184].map((height, index) => (
        <SkeletonBlock
          key={index}
          height={height}
          radius='md'
        />
      ))}
    </SkeletonGroup>
  )
}
