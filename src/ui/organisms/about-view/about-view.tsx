import { Icon } from '@/ui/atoms/icon/icon'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import {
  Bell,
  Braces,
  FileUp,
  Goal,
  Image as ImageIcon,
  LayoutGrid,
  MessageCircleText,
  Paperclip,
  ShieldCheck,
  WalletMinimal,
} from 'lucide-react-native'
import { ScrollView, View } from 'react-native'
import { ABOUT_APP_ICON_SIZE, ABOUT_FEATURE_ICON_SIZE, styles } from './about-view.styles'

export interface AboutViewProps {
  /** The app's version, from the app config: "1.3.0". */
  version: string
  onBack: () => void
}

const FEATURES = [
  { icon: MessageCircleText, text: 'Reads bank SMS when you ask' },
  { icon: Bell, text: 'Reminds you to scan, when you turn it on' },
  { icon: FileUp, text: 'Imports Excel and CSV statements' },
  { icon: ImageIcon, text: 'Reads payment screenshots you share' },
  { icon: Paperclip, text: 'Keeps receipts with their expenses' },
  { icon: Goal, text: 'Monthly budget with a daily pace' },
  { icon: LayoutGrid, text: 'Categories that learn from your choices' },
  { icon: Braces, text: 'Learns each bank’s message formats' },
]

// 55 ends with "Export it as a CSV file or delete it at any moment"; the app says where each is.
export const ABOUT_PRIVACY =
  'Rose has no internet permission. The payment screenshots you share are read on this phone. They and your receipts are left out of Android’s backup, and deleted with their expense. Everything is stored on this phone. Message text, statement descriptions and payment screenshots are stored encrypted and never leave it. Receipts are stored encrypted too, and leave it only when you share one. Export your expenses as a CSV file from History, or delete everything at any moment from Settings.'

/** About Rose Wallet (55): the app's name and version, what it does, and how it keeps the data private. */
export function AboutView({ version, onBack }: AboutViewProps) {
  return (
    <View style={styles.container}>
      <AppBar
        title='About Rose Wallet'
        onBack={onBack}
      />
      <ScrollView
        testID='about-content'
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.brand}>
          <View style={styles.appIcon}>
            <Icon
              icon={WalletMinimal}
              color='actionPrimaryFg'
              size={ABOUT_APP_ICON_SIZE}
            />
          </View>
          <View
            testID='about-version'
            accessible
            accessibilityLabel={`Rose Wallet, version ${version}`}
          >
            <Text variant='headingMd'>Rose Wallet</Text>
            <Text
              variant='caption'
              tone='subtle'
              style={styles.version}
            >
              Version {version}
            </Text>
          </View>
        </View>
        <Text
          variant='caption'
          tone='muted'
          paragraph
        >
          A private expense tracker for Android. Rose adds up what you spend from bank SMS, statements, payment
          screenshots and what you type in, all on this phone.
        </Text>
        <Surface
          testID='about-features'
          style={styles.features}
        >
          {FEATURES.map(({ icon, text }) => (
            <View
              key={text}
              style={styles.feature}
            >
              <View style={styles.featureIcon}>
                <Icon
                  icon={icon}
                  color='brandLink'
                  size={ABOUT_FEATURE_ICON_SIZE}
                />
              </View>
              <Text
                variant='caption'
                style={styles.featureText}
              >
                {text}
              </Text>
            </View>
          ))}
        </Surface>
        <Surface
          testID='about-privacy'
          tone='inset'
          style={styles.privacy}
        >
          <View style={styles.privacyTitle}>
            <Icon
              icon={ShieldCheck}
              color='brandLink'
              size={ABOUT_FEATURE_ICON_SIZE}
            />
            <Text
              variant='caption'
              weight='semibold'
              accessibilityRole='header'
            >
              Privacy
            </Text>
          </View>
          <Text
            variant='caption'
            tone='muted'
            paragraph
          >
            {ABOUT_PRIVACY}
          </Text>
        </Surface>
      </ScrollView>
    </View>
  )
}
