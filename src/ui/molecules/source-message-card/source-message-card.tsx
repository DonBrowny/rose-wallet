import { Icon } from '@/ui/atoms/icon/icon'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import type { LucideIcon } from 'lucide-react-native'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { SOURCE_ICON_SIZE, styles } from './source-message-card.styles'

interface SourceMessageCardBaseProps {
  /** The source's icon: a message for an SMS, a bank for a statement line. */
  icon: LucideIcon
  /** The message or statement line, as it arrived. */
  text: string
  /** The line under the text: "Kept encrypted on this phone". */
  footnote: string
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/** On Expense detail (10, 58): a dashed card under a heading in capitals. */
export interface SourceMessageCardDetailProps extends SourceMessageCardBaseProps {
  form?: 'detail'
  /** "Parsed from this message". Drawn in capitals. */
  heading: string
}

/** On Edit expense (59): a solid card with who sent it and when. */
export interface SourceMessageCardEditProps extends SourceMessageCardBaseProps {
  form: 'edit'
  /** "AD-ICICIT-S", the statement template's name ("HDFC savings"), or "Bank statement". */
  title: string
  /** "14 Dec · 9:21 AM". */
  date: string
}

export type SourceMessageCardProps = SourceMessageCardDetailProps | SourceMessageCardEditProps

/** The text an expense was read from, in the mono font: an SMS or a statement line. */
export function SourceMessageCard(props: SourceMessageCardProps) {
  const { icon, text, footnote, testID, style } = props
  const form = props.form ?? 'detail'

  return (
    <Surface
      testID={testID}
      tone='inset'
      dashed={form === 'detail'}
      style={[styles.card(form), style]}
    >
      <View style={styles.head(form)}>
        <Icon
          icon={icon}
          color='brandLink'
          size={SOURCE_ICON_SIZE[form]}
        />
        {props.form === 'edit' ? (
          <>
            <Text
              variant='caption'
              weight='semibold'
              numberOfLines={1}
              style={styles.title}
            >
              {props.title}
            </Text>
            <Text
              variant='meta'
              tone='subtle'
              style={styles.date}
            >
              {props.date}
            </Text>
          </>
        ) : (
          <Text
            variant='label'
            tone='subtle'
            style={styles.title}
          >
            {props.heading}
          </Text>
        )}
      </View>
      <Text
        variant='mono'
        tone='muted'
        paragraph
        selectable
      >
        {text}
      </Text>
      <Text
        variant='meta'
        tone='subtle'
        style={styles.footnote(form)}
      >
        {footnote}
      </Text>
    </Surface>
  )
}
