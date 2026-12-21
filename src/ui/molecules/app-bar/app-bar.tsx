import { BrandMark } from '@/ui/atoms/brand-mark/brand-mark'
import { IconButton } from '@/ui/atoms/icon-button/icon-button'
import { Text } from '@/ui/atoms/text/text'
import { ArrowLeft, History, Settings, type LucideIcon } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { HOME_ICON_SIZE, styles } from './app-bar.styles'

interface AppBarBaseProps {
  /**
   * Pads the bar by the status bar's height. On when the bar is the screen's header (AppBarHeader);
   * off when the screen already keeps clear of the status bar.
   */
  safeTop?: boolean
  testID?: string
}

/** A sub-screen: Back, the screen's title and an optional slot on the right. */
export interface SubScreenAppBarProps extends AppBarBaseProps {
  form?: 'sub'
  title: string
  /** Called by the Back button. Without it there is no Back button. */
  onBack?: () => void
  /** What Back does, read by TalkBack. Defaults to "Back". */
  backLabel?: string
  /** Back's icon. Defaults to an arrow; New expense (11) draws an X. */
  backIcon?: LucideIcon
  /**
   * A status pill, the Segmented control or an IconButton. An IconButton at the end gives back the
   * 12 dp around its icon with `marginRight: -12`, as Back does on the left.
   */
  right?: ReactNode
}

/** Home: the month with History and Settings. */
export interface HomeAppBarProps extends AppBarBaseProps {
  form: 'home'
  /** The month shown: "August 2026". */
  month: string
  onHistory: () => void
  onSettings: () => void
}

export type AppBarProps = SubScreenAppBarProps | HomeAppBarProps

/** The bar at the top of a screen, in its two forms: a sub-screen and Home. */
export function AppBar(props: AppBarProps) {
  if (props.form === 'home') return <HomeAppBar {...props} />
  return <SubScreenAppBar {...props} />
}

function SubScreenAppBar({
  title,
  onBack,
  backLabel = 'Back',
  backIcon = ArrowLeft,
  right,
  safeTop = false,
  testID,
}: SubScreenAppBarProps) {
  return (
    <View
      testID={testID}
      style={styles.sub(safeTop)}
    >
      {onBack ? (
        <IconButton
          icon={backIcon}
          accessibilityLabel={backLabel}
          onPress={onBack}
          style={styles.back}
        />
      ) : null}
      <View style={styles.title}>
        <Text
          variant='title'
          accessibilityRole='header'
          numberOfLines={1}
        >
          {title}
        </Text>
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  )
}

function HomeAppBar({ month, onHistory, onSettings, safeTop = false, testID }: HomeAppBarProps) {
  return (
    <View
      testID={testID}
      style={styles.home(safeTop)}
    >
      <View style={styles.month}>
        <BrandMark />
        <Text
          variant='body'
          weight='medium'
          accessibilityRole='header'
        >
          {month}
        </Text>
      </View>
      <View style={styles.homeActions}>
        <IconButton
          icon={History}
          accessibilityLabel='History'
          color='textSubtle'
          iconSize={HOME_ICON_SIZE}
          onPress={onHistory}
        />
        <IconButton
          icon={Settings}
          accessibilityLabel='Settings'
          color='textSubtle'
          iconSize={HOME_ICON_SIZE}
          onPress={onSettings}
          style={styles.homeSecond}
        />
      </View>
    </View>
  )
}

/**
 * What an Expo Router stack passes to `header`. Only the parts AppBarHeader reads, so the stack's own
 * header props fit it.
 */
export interface AppBarHeaderProps {
  navigation: { goBack: () => void }
  route: { name: string }
  options: { title?: string; headerRight?: (props: { canGoBack: boolean }) => ReactNode }
  /** Set when there is a screen to go back to. */
  back?: object
}

/**
 * The sub-screen AppBar as an Expo Router header:
 *
 * ```tsx
 * <Stack screenOptions={{ header: (props) => <AppBarHeader {...props} /> }} />
 * ```
 *
 * The title is the screen's `title` option, Back goes back when there is a screen to go back to, and
 * `headerRight` fills the right slot. The bar pads the status bar.
 */
export function AppBarHeader({ navigation, route, options, back }: AppBarHeaderProps) {
  return (
    <AppBar
      title={options.title ?? route.name}
      onBack={back ? () => navigation.goBack() : undefined}
      right={options.headerRight?.({ canGoBack: back != null })}
      safeTop
    />
  )
}
