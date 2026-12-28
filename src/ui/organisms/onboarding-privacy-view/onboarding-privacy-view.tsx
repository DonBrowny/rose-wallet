import { Button } from '@/ui/atoms/button/button'
import { HeroTile } from '@/ui/atoms/hero-tile/hero-tile'
import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { OnboardingPage } from '@/ui/organisms/onboarding-page/onboarding-page'
import { EyeOff, FileLock, Lock, WifiOff, type LucideIcon } from 'lucide-react-native'
import { View } from 'react-native'
import { PROMISE_ICON_SIZE, styles } from './onboarding-privacy-view.styles'

export interface OnboardingPrivacyViewProps {
  /** SMS access is not allowed yet: a line above the button says why Android may ask for it next. */
  smsNote: boolean
  /** "Set up in 30 seconds". */
  onStart: () => void
  /** The SMS prompt is open: the button is off, so a second tap asks nothing twice. */
  starting?: boolean
}

const PROMISES: { icon: LucideIcon; text: string }[] = [
  { icon: WifiOff, text: 'No internet permission requested' },
  { icon: EyeOff, text: 'No analytics, no crash reporting, no ads' },
  { icon: FileLock, text: 'Stored only on this phone — yours to export or wipe' },
]

/** Onboarding's first page (01-Main): what Rose Wallet does with the user's data. */
export function OnboardingPrivacyView({ smsNote, onStart, starting = false }: OnboardingPrivacyViewProps) {
  return (
    <OnboardingPage
      testID='onboarding-privacy'
      step={1}
      footer={
        <>
          {smsNote ? (
            <Text
              testID='onboarding-sms-note'
              variant='caption'
              tone='muted'
              paragraph
            >
              Next, Android may ask you to let Rose read your SMS, to find expenses in bank messages. You can say no and
              add them yourself.
            </Text>
          ) : null}
          <Button
            testID='onboarding-start'
            label='Set up in 30 seconds'
            fullWidth
            disabled={starting}
            onPress={onStart}
          />
        </>
      }
    >
      <HeroTile
        icon={Lock}
        style={styles.tile}
      />
      <Text
        variant='headingXl'
        accessibilityRole='header'
        style={styles.heading}
      >
        {'Nothing\nleaves this\nphone.'}
      </Text>
      <Text
        variant='body'
        tone='muted'
        paragraph
        style={styles.text}
      >
        Rose Wallet has no account, no server and no network permission. Messages and payment screenshots are read on
        this phone. They are stored encrypted and never leave it. Everything is stored on this phone. Export it as a CSV
        file or delete it at any moment.
      </Text>
      <View style={styles.promises}>
        {PROMISES.map(({ icon, text }) => (
          <View
            key={text}
            style={styles.promise}
          >
            <View style={styles.promiseIcon}>
              <Icon
                icon={icon}
                color='brandLink'
                size={PROMISE_ICON_SIZE}
              />
            </View>
            <Text
              variant='caption'
              tone='secondary'
              paragraph
              style={styles.promiseText}
            >
              {text}
            </Text>
          </View>
        ))}
      </View>
    </OnboardingPage>
  )
}
