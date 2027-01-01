// Pure helpers for the gallery device tools (`pnpm gallery:open`, `gallery:shots`, `gallery:stories`).
// No device or file access here, so the specs can cover them.

export const APP_ID = 'com.rosewallet.app'
export const DEFAULT_METRO_PORT = 8081

/** The registered themes, in the gallery's order. A spec checks this against `themeNames` in `src/unistyles.ts`. */
export const GALLERY_THEMES = ['light', 'dark', 'extraDark'] as const

/** Maestro sends usage analytics unless it is told not to. Every Maestro run gets these. */
export const MAESTRO_ENV = {
  MAESTRO_CLI_NO_ANALYTICS: '1',
  MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED: 'true',
} as const

// encodeURIComponent leaves !'()* as they are. Encode them too, so the URL is safe inside single quotes.
function encodeParam(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
}

/** The deep link that opens a story, and optionally a theme, in the gallery. */
export function galleryUrl(storyId?: string, theme?: string): string {
  const params: string[] = []
  if (storyId) {
    params.push(`story=${encodeParam(storyId)}`)
  }
  if (theme) {
    params.push(`theme=${encodeParam(theme)}`)
  }

  return params.length ? `rosewallet://gallery?${params.join('&')}` : 'rosewallet://gallery'
}

/** Quotes a value for the device's shell: `adb shell` joins its arguments into one command line. */
export function deviceShellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`
}

/** `adb` arguments that fire a deep link at the app. */
export function deepLinkAdbArgs(url: string): string[] {
  return ['shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', deviceShellQuote(url), APP_ID]
}

/**
 * The URL that starts the dev client on the Metro server at `port` (after `adb reverse` for that port). Its flags leave out
 * what covers a build that was just installed: the note that explains the dev menu, the floating "Tools" button, and the
 * menu itself. The first and the last are for good: `__expo_disable_auto_launch` would keep the menu away from this start
 * only, and it would then open at the next one that has no flags.
 */
export function devClientUrl(port: number): string {
  return `rosewallet://expo-development-client/?url=${encodeParam(`http://localhost:${port}`)}&__expo_disable_onboarding=1&__expo_disable_fab=1&disableAutoLaunch=1`
}

export function parsePort(value: string | undefined): number {
  if (value === undefined) {
    return DEFAULT_METRO_PORT
  }

  const port = Number(value)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Not a port: "${value}".`)
  }

  return port
}

/** Serials of the devices in `adb devices` output that are online. */
export function onlineSerials(adbDevicesOutput: string): string[] {
  return adbDevicesOutput
    .split('\n')
    .slice(1)
    .map((line) => line.trim().split(/\s+/))
    .filter(([serial, state]) => serial && state === 'device')
    .map(([serial]) => serial)
}

/**
 * The device to use: the one asked for (`-s`, else `ANDROID_SERIAL`), or the only one online.
 * Throws when there is none, or more than one and no choice.
 */
export function chooseSerial(requested: string | undefined, online: string[]): string {
  if (requested) {
    if (!online.includes(requested)) {
      throw new Error(`Device ${requested} is not online. Online: ${online.join(', ') || 'none'}.`)
    }
    return requested
  }

  if (online.length === 1) {
    return online[0]
  }

  if (online.length === 0) {
    throw new Error('No device is online. Start the emulator first.')
  }

  throw new Error(`More than one device is online (${online.join(', ')}). Choose one with -s <serial>.`)
}

export interface StoryEntry {
  id: string
  type?: string
  tags?: string[]
}

/**
 * Story IDs that start with one of the comma-separated `filter` prefixes, in index order. `all` matches every
 * story. Docs entries and stories hidden from the sidebar (`!dev`) are left out.
 */
export function filterStoryIds(entries: StoryEntry[], filter: string): string[] {
  const prefixes = filter
    .split(',')
    .map((prefix) => prefix.trim().toLowerCase())
    .filter(Boolean)
  const matchesAll = prefixes.includes('all')

  return entries
    .filter((entry) => (entry.type ?? 'story') === 'story')
    .filter((entry) => !entry.tags || entry.tags.includes('dev'))
    .map((entry) => entry.id)
    .filter((id) => matchesAll || prefixes.some((prefix) => id.startsWith(prefix)))
}

export function parseThemes(value: string | undefined): string[] {
  if (value === undefined) {
    return [...GALLERY_THEMES]
  }

  const themes = value
    .split(',')
    .map((theme) => theme.trim())
    .filter(Boolean)
  const unknown = themes.filter((theme) => !(GALLERY_THEMES as readonly string[]).includes(theme))
  if (unknown.length || !themes.length) {
    throw new Error(`Unknown theme: ${unknown.join(', ') || '(none)'}. Themes: ${GALLERY_THEMES.join(', ')}.`)
  }

  return themes
}

/** The screenshot's name, without `.png`. */
export function screenshotName(storyId: string, theme: string): string {
  return `${storyId}-${theme}`
}

export interface Shot {
  storyId: string
  theme: string
}

/** Every story in every theme, theme by theme within each story. */
export function shotsFor(storyIds: string[], themes: string[]): Shot[] {
  return storyIds.flatMap((storyId) => themes.map((theme) => ({ storyId, theme })))
}

/**
 * One Maestro flow that runs `open-story.yaml` for each shot, so Maestro starts once for the whole pass.
 * A shot that fails is optional: the pass goes on, and the missing screenshot is reported at the end.
 */
export function shotsFlow(shots: Shot[], openStoryFile: string): string {
  const steps = shots.map(({ storyId, theme }) =>
    [
      '- runFlow:',
      `    file: ${JSON.stringify(openStoryFile)}`,
      '    optional: true',
      '    env:',
      `      STORY: ${JSON.stringify(storyId)}`,
      `      THEME: ${JSON.stringify(theme)}`,
    ].join('\n')
  )

  return [`appId: ${APP_ID}`, 'name: Gallery screenshots', '---', ...steps, ''].join('\n')
}
