import { Icon } from '@/ui/atoms/icon/icon'
import { Spinner } from '@/ui/atoms/spinner/spinner'
import { Text } from '@/ui/atoms/text/text'
import { Check } from 'lucide-react-native'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { DONE_ICON_SIZE, styles, type StepState } from './progress-steps.styles'

export interface ProgressStep {
  label: string
  /** A line under the step while it runs: "Comparing the statement with…". */
  detail?: string
}

export interface ProgressStepsProps {
  steps: ProgressStep[]
  /** The step running now, from 0. Steps before it are done. */
  current: number
  /** The ring of the running step turns, unless Reduce Motion is on. False holds it still, for screenshots. */
  animate?: boolean
  testID?: string
  style?: StyleProp<ViewStyle>
}

function Marker({ state, animate }: { state: StepState; animate: boolean }) {
  if (state === 'now') return <Spinner animate={animate} />
  return (
    <View style={styles.marker(state)}>
      {state === 'done' ? (
        <Icon
          icon={Check}
          color='surface1'
          size={DONE_ICON_SIZE}
          strokeWidth={3}
        />
      ) : null}
    </View>
  )
}

const SPOKEN: Record<StepState, string> = { done: 'done', now: 'in progress', todo: 'to do' }

/**
 * Steps of a job that runs for a while: done, running and still to do (29). TalkBack hears each change of
 * step, politely, from the live region.
 */
export function ProgressSteps({ steps, current, animate = true, testID, style }: ProgressStepsProps) {
  return (
    <View
      testID={testID}
      accessibilityLiveRegion='polite'
      style={[styles.list, style]}
    >
      {steps.map(({ label, detail }, index) => {
        const state: StepState = index < current ? 'done' : index === current ? 'now' : 'todo'
        return (
          <View
            key={label}
            testID={testID ? `${testID}-${index}` : undefined}
            accessible
            accessibilityLabel={`${label}, ${SPOKEN[state]}`}
            accessibilityState={{ busy: state === 'now' }}
            style={styles.step}
          >
            <View style={styles.markerFrame}>
              <Marker
                state={state}
                animate={animate}
              />
            </View>
            <View style={styles.text}>
              <Text
                weight='medium'
                tone={state === 'todo' ? 'subtle' : 'primary'}
              >
                {label}
              </Text>
              {detail && state === 'now' ? (
                <Text
                  variant='meta'
                  tone='muted'
                  paragraph
                  style={styles.detail}
                >
                  {detail}
                </Text>
              ) : null}
            </View>
          </View>
        )
      })}
    </View>
  )
}
