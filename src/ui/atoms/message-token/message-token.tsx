import { Text } from '@/ui/atoms/text/text'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { messageItems, styles, type MessagePart } from './message-token.styles'

export interface MessageTokenProps {
  /** The message in order, with the amount and the merchant as tagged parts. See `tagMessage`. */
  parts: MessagePart[]
  /** Draws the message in a surfaceInset well (default). Leave it off for a message already on a card. */
  well?: boolean
  /** The parts are a format's template (`templateParts`): each tag is a named slot, drawn with an edge. */
  template?: boolean
  /** Each tagged part gets `${testID}-${tag}`. */
  testID?: string
  /** Layout only: margins, width. */
  style?: StyleProp<ViewStyle>
}

/**
 * An SMS as the app read it: monospace text, with the amount and the merchant highlighted. TalkBack
 * reads the whole message as one.
 *
 * `<MessageToken parts={tagMessage(sms.body, { amount: '480.00', merchant: 'BLUE TOKAI' })} />`
 */
export function MessageToken({ parts, well = true, template = false, testID, style }: MessageTokenProps) {
  const items = messageItems(parts)

  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={parts.map((part) => part.text).join('')}
      style={[styles.message(well), style]}
    >
      {items.map((item, index) => {
        if (item.kind === 'break') {
          return (
            <View
              key={index}
              style={styles.lineBreak}
            />
          )
        }
        return (
          <View
            key={index}
            style={styles.word}
          >
            {item.runs.map((run, runIndex) =>
              run.tag ? (
                <View
                  key={runIndex}
                  testID={testID ? `${testID}-${run.tag}` : undefined}
                  style={styles.tag(run.tag, template)}
                >
                  <Text
                    variant='mono'
                    style={styles.tagText(run.tag)}
                  >
                    {run.text}
                  </Text>
                </View>
              ) : (
                <Text
                  key={runIndex}
                  variant='mono'
                  tone='subtle'
                  style={styles.run}
                >
                  {run.text}
                </Text>
              )
            )}
          </View>
        )
      })}
    </View>
  )
}
