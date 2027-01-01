import type { MessageFormatDetail } from '@/types/message-format'
import { Icon } from '@/ui/atoms/icon/icon'
import { MessageToken } from '@/ui/atoms/message-token/message-token'
import { SkeletonBlock, SkeletonGroup } from '@/ui/atoms/skeleton-block/skeleton-block'
import { StatusPill } from '@/ui/atoms/status-pill/status-pill'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { FooterActionBar } from '@/ui/molecules/footer-action-bar/footer-action-bar'
import { GroupHeader } from '@/ui/molecules/group-header/group-header'
import { SampleMessageCard } from '@/ui/molecules/sample-message-card/sample-message-card'
import { SectionLabel } from '@/ui/molecules/section-label/section-label'
import { FORMAT_DECIDER } from '@/db/schema'
import { builtFromNote, ROSE_APPROVED_NOTE, STOPPED_READING_NOTE } from '@/utils/message-format/built-from'
import { FORMAT_STATUS } from '@/utils/message-format/format-filter'
import { formatHeading } from '@/utils/message-format/format-kind'
import { senderName } from '@/utils/message-format/sender-name'
import { templateParts } from '@/utils/message-format/template-parts'
import { CircleAlert, Landmark, RotateCw } from 'lucide-react-native'
import { ScrollView, View } from 'react-native'
import { SENDER_ICON_SIZE, styles } from './format-derived-view.styles'

export interface FormatDerivedViewProps {
  /** Undefined while it loads. */
  format?: MessageFormatDetail
  /** The format could not be loaded, or is gone. */
  failed?: boolean
  onRetry: () => void
  /** How many messages the user tagged for it. */
  examples: number
  now: Date
  /** Back, and Done. */
  onBack: () => void
  /** Tags the examples again. */
  onRedo: () => void
  onStopUsing: () => void
  /** Takes an ignored format back to Needs review. */
  onBringBack: () => void
  /** Takes a format Rose approved by itself back to Needs review, for good (#282). */
  onAskAgain: () => void
}

/**
 * A format in use (18): its template, and what Rose reads with it from its latest messages. An ignored format
 * shows the same, with a way back instead of Redo and Stop using. One that Rose approved by itself says so, and has Ask
 * me again in place of Stop using (#282). One that no longer reads its newest messages says so, and names Redo (#283).
 */
export function FormatDerivedView({ format, failed = false, onRetry, ...rest }: FormatDerivedViewProps) {
  if (format) {
    return (
      <Format
        {...rest}
        format={format}
      />
    )
  }

  return (
    <View style={styles.container}>
      <AppBar
        title='Message format'
        onBack={rest.onBack}
      />
      {failed ? (
        <EmptyState
          testID='format-error'
          icon={CircleAlert}
          title='Something went wrong'
          text='Rose couldn’t open this message format. Try again, or go back to the list.'
          actionLabel='Try again'
          actionIcon={RotateCw}
          onAction={onRetry}
          style={styles.state}
        />
      ) : (
        <SkeletonGroup
          testID='format-loading'
          accessibilityLabel='Loading the message format'
          style={styles.loading}
        >
          {[42, 104, 104, 104].map((height, index) => (
            <SkeletonBlock
              key={index}
              height={height}
              radius='md'
            />
          ))}
        </SkeletonGroup>
      )}
    </View>
  )
}

function Format({
  format,
  examples,
  now,
  onBack,
  onRedo,
  onStopUsing,
  onBringBack,
  onAskAgain,
}: Omit<FormatDerivedViewProps, 'failed' | 'onRetry'> & { format: MessageFormatDetail }) {
  const status = FORMAT_STATUS[format.status]
  const isIgnored = status === 'ignored'
  const isRoses = status === 'inUse' && format.decidedBy === FORMAT_DECIDER.Rose
  const isStopped = status === 'inUse' && !!format.stoppedReading
  const hasLatest = format.latest.length > 0
  const note = isIgnored
    ? 'Rose leaves messages in this format out. Bring it back to review it again.'
    : isStopped
      ? STOPPED_READING_NOTE
      : isRoses
        ? ROSE_APPROVED_NOTE
        : builtFromNote(examples)

  return (
    <View style={styles.container}>
      <AppBar
        title={formatHeading(format).title}
        onBack={onBack}
        right={
          <View style={styles.status}>
            <StatusPill
              testID='format-status'
              status={status}
            />
          </View>
        }
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Surface style={styles.sender}>
          <Icon
            icon={Landmark}
            size={SENDER_ICON_SIZE}
            color='brandLink'
          />
          <Text
            variant='caption'
            tone='secondary'
            style={styles.senderName}
          >
            {senderName(format.sender)}
          </Text>
        </Surface>
        <SectionLabel
          testID='format-template-label'
          // A format Rose approved by itself was derived from no examples the user tagged (#282).
          title={isIgnored || isRoses ? 'Format' : 'Format derived from your examples'}
          actionLabel={isIgnored ? undefined : 'Redo'}
          onAction={onRedo}
          style={styles.label}
        />
        <Surface
          tone='inset'
          style={styles.template}
        >
          <MessageToken
            testID='format-template'
            parts={templateParts(format.template)}
            template
            well={false}
          />
        </Surface>
        <Text
          testID='format-note'
          variant='meta'
          tone={isStopped ? 'warning' : 'subtle'}
          paragraph
          style={styles.note}
        >
          {note}
        </Text>
        <GroupHeader
          testID='format-messages-label'
          title='Messages in this format'
          total={hasLatest ? `${format.latest.length} of ${format.messages.toLocaleString('en-IN')}` : undefined}
          style={styles.messagesLabel}
        />
        {hasLatest ? null : (
          <Text
            variant='caption'
            tone='muted'
          >
            {format.messages > 0 ? 'Rose couldn’t open these messages.' : 'No messages in this format yet.'}
          </Text>
        )}
        <View style={styles.messages}>
          {format.latest.map((message, index) => (
            <SampleMessageCard
              key={message.id}
              testID={`format-sample-${index}`}
              message={message}
              template={format.template}
              now={now}
            />
          ))}
        </View>
        <Text
          variant='meta'
          tone='subtle'
          paragraph
          style={styles.note}
        >
          Message text stays encrypted on this phone.
        </Text>
      </ScrollView>
      <FooterActionBar
        secondary={
          isIgnored
            ? { label: 'Bring back', onPress: onBringBack, testID: 'format-bring-back' }
            : isRoses
              ? { label: 'Ask me again', onPress: onAskAgain, testID: 'format-ask-again' }
              : { label: 'Stop using', onPress: onStopUsing, testID: 'format-stop-using' }
        }
        primary={{ label: 'Done', onPress: onBack, testID: 'format-done' }}
      />
    </View>
  )
}
