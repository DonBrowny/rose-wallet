import type { ExpoConfig } from 'expo/config'
import pkg from './package.json'

/** The build profiles that go to the Play Store. They run the bundled code, so they never reach a network. */
const STORE_PROFILES = ['beta', 'production']

/**
 * Permissions Expo and the libraries declare that a store build does not use. The statement picker and the
 * CSV export go through the system's file picker and share sheet, which need no storage permission. Development
 * builds keep them all: they load the code from Metro, and the dev menu draws over other apps.
 *
 * The notification permission of modules/rose-reminders waits here until scan reminders are on in store builds (#295).
 */
const STORE_BLOCKED_PERMISSIONS = [
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.WRITE_EXTERNAL_STORAGE',
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.VIBRATE',
  'android.permission.POST_NOTIFICATIONS',
]

/** The permissions removed from the merged manifest of a build made with the given EAS profile. */
export function blockedPermissions(profile: string | undefined): string[] {
  return isStoreBuild(profile) ? STORE_BLOCKED_PERMISSIONS : []
}

function isStoreBuild(profile: string | undefined): boolean {
  return profile !== undefined && STORE_PROFILES.includes(profile)
}

/**
 * The ground of the splash screen in each theme of the app: the theme's bgScreen, so that the first screen follows
 * without a flash. Written out, because this file is read by tools that load no other TypeScript file:
 * app.config.spec.ts fails when one differs from its theme.
 */
const SPLASH_GROUNDS = { light: '#f6f1e7', dark: '#010d1e', extraDark: '#0a0a0a' }

/** Each theme's overlayScrim, as Android writes a colour: #AARRGGBB. Written out for the same reason, and checked too. */
const SHARE_SCRIMS = { light: '#6b14211f', dark: '#bd000814', extraDark: '#b8000000' }

const config: ExpoConfig = {
  name: 'Rose Wallet',
  slug: 'rose-wallet',
  version: pkg.version,
  orientation: 'portrait',
  icon: './src/assets/images/icon.png',
  scheme: 'rosewallet',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.rosewallet.app',
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './src/assets/images/icon.png',
      backgroundColor: '#ffffff',
    },
    package: 'com.rosewallet.app',
    blockedPermissions: blockedPermissions(process.env.EAS_BUILD_PROFILE),
  },
  web: {
    bundler: 'metro',
    output: 'static',
    favicon: './src/assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        image: './src/assets/images/splash.png',
        // By the phone's dark mode, as the app itself, until a theme is chosen. Below Android 12 also after that.
        backgroundColor: SPLASH_GROUNDS.light,
        dark: { backgroundColor: SPLASH_GROUNDS.dark },
        // The circle that Android 12 and later show, in dp. The Rose is inside the one that fits the image.
        imageWidth: 192,
        resizeMode: 'contain',
      },
    ],
    // From Android 12 on, by the theme chosen in the app.
    ['./modules/rose-splash/app.plugin.js', { grounds: SPLASH_GROUNDS }],
    // Rose in Android's share drawer.
    ['./modules/rose-share/app.plugin.js', { scrims: SHARE_SCRIMS }],
    // ML Kit reads images on the phone. It brings Google's usage reporting, which is left out of every build.
    './modules/rose-text-reader/app.plugin.js',
    // The phone's camera app takes a photo of a receipt. No build of Rose has the camera permission.
    './modules/rose-camera/app.plugin.js',
    [
      'expo-font',
      {
        // Android names each font family after its file: theme.fonts in src/theme uses these names.
        fonts: [
          // Body font in every theme. Inter 700 is left out: no screen uses it.
          'node_modules/@expo-google-fonts/inter/300Light/Inter_300Light.ttf',
          'node_modules/@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf',
          'node_modules/@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf',
          'node_modules/@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf',
          // Display fonts: Light, Dark and Extra dark.
          'node_modules/@expo-google-fonts/fraunces/500Medium/Fraunces_500Medium.ttf',
          'node_modules/@expo-google-fonts/fraunces/600SemiBold/Fraunces_600SemiBold.ttf',
          'node_modules/@expo-google-fonts/space-grotesk/500Medium/SpaceGrotesk_500Medium.ttf',
          'node_modules/@expo-google-fonts/space-grotesk/600SemiBold/SpaceGrotesk_600SemiBold.ttf',
          'node_modules/@expo-google-fonts/inter-tight/500Medium/InterTight_500Medium.ttf',
          'node_modules/@expo-google-fonts/inter-tight/600SemiBold/InterTight_600SemiBold.ttf',
          // Message text and the cells of a statement, in every theme.
          'node_modules/@expo-google-fonts/ibm-plex-mono/500Medium/IBMPlexMono_500Medium.ttf',
        ],
      },
    ],
    'expo-sqlite',
    'expo-status-bar',
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    // Whether Settings has Scan reminders: SCAN_REMINDERS_ON in src/utils/reminder/scan-reminders-on.ts. Until #295 no
    // store build does.
    scanReminders: !isStoreBuild(process.env.EAS_BUILD_PROFILE),
    router: {},
    eas: {
      projectId: 'c2824237-9f61-452b-b61b-243e51fdbd3d',
    },
  },
  owner: 'donbrowny',
}

export default config
