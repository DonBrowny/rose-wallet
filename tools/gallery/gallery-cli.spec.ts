import { themeNames } from '@/unistyles'
import {
  chooseSerial,
  deepLinkAdbArgs,
  devClientUrl,
  deviceShellQuote,
  filterStoryIds,
  GALLERY_THEMES,
  galleryUrl,
  onlineSerials,
  parsePort,
  parseThemes,
  screenshotName,
  shotsFlow,
  shotsFor,
} from './gallery-cli'

describe('GALLERY_THEMES', () => {
  it('matches the registered themes', () => {
    expect([...GALLERY_THEMES]).toEqual(themeNames)
  })
})

describe('galleryUrl', () => {
  it('builds a link with a story and a theme', () => {
    expect(galleryUrl('atoms-button--kinds', 'extraDark')).toBe(
      'rosewallet://gallery?story=atoms-button--kinds&theme=extraDark'
    )
  })

  it('leaves out what is not given', () => {
    expect(galleryUrl('atoms-button--kinds')).toBe('rosewallet://gallery?story=atoms-button--kinds')
    expect(galleryUrl(undefined, 'dark')).toBe('rosewallet://gallery?theme=dark')
    expect(galleryUrl()).toBe('rosewallet://gallery')
  })

  it('encodes characters that would break the URL or the shell', () => {
    expect(galleryUrl("a b&c=d'e(f)!*", 'x/y')).toBe(
      'rosewallet://gallery?story=a%20b%26c%3Dd%27e%28f%29%21%2A&theme=x%2Fy'
    )
  })
})

describe('deviceShellQuote', () => {
  it('single-quotes a value, so & and ? reach am start as they are', () => {
    expect(deviceShellQuote('rosewallet://gallery?story=a&theme=b')).toBe("'rosewallet://gallery?story=a&theme=b'")
  })

  it('escapes a single quote', () => {
    expect(deviceShellQuote("it's")).toBe("'it'\\''s'")
  })
})

describe('deepLinkAdbArgs', () => {
  it('starts a VIEW intent for the app with the quoted link', () => {
    expect(deepLinkAdbArgs('rosewallet://gallery?story=a&theme=b')).toEqual([
      'shell',
      'am',
      'start',
      '-a',
      'android.intent.action.VIEW',
      '-d',
      "'rosewallet://gallery?story=a&theme=b'",
      'com.rosewallet.app',
    ])
  })
})

describe('devClientUrl', () => {
  it('points the dev client at Metro on the port', () => {
    expect(devClientUrl(8083)).toBe(
      'rosewallet://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8083&__expo_disable_onboarding=1&__expo_disable_fab=1&disableAutoLaunch=1'
    )
  })
})

describe('parsePort', () => {
  it('defaults to 8081', () => {
    expect(parsePort(undefined)).toBe(8081)
  })

  it('reads a port', () => {
    expect(parsePort('8083')).toBe(8083)
  })

  it('rejects what is not a port', () => {
    expect(() => parsePort('abc')).toThrow('Not a port: "abc".')
    expect(() => parsePort('0')).toThrow()
    expect(() => parsePort('70000')).toThrow()
    expect(() => parsePort('80.5')).toThrow()
  })
})

describe('onlineSerials', () => {
  it('lists the devices that are online', () => {
    const output = [
      'List of devices attached',
      'emulator-5554\tdevice',
      'emulator-5556\toffline',
      'R58M\tunauthorized',
      'emulator-5558\tdevice',
      '',
    ].join('\n')

    expect(onlineSerials(output)).toEqual(['emulator-5554', 'emulator-5558'])
  })

  it('lists none when nothing is attached', () => {
    expect(onlineSerials('List of devices attached\n\n')).toEqual([])
  })
})

describe('chooseSerial', () => {
  it('takes the device asked for', () => {
    expect(chooseSerial('emulator-5556', ['emulator-5554', 'emulator-5556'])).toBe('emulator-5556')
  })

  it('rejects a device that is not online', () => {
    expect(() => chooseSerial('emulator-5560', ['emulator-5554'])).toThrow(
      'Device emulator-5560 is not online. Online: emulator-5554.'
    )
  })

  it('takes the only device online', () => {
    expect(chooseSerial(undefined, ['emulator-5554'])).toBe('emulator-5554')
  })

  it('asks for a choice when several are online', () => {
    expect(() => chooseSerial(undefined, ['emulator-5554', 'emulator-5556'])).toThrow('Choose one with -s <serial>.')
  })

  it('says so when none is online', () => {
    expect(() => chooseSerial(undefined, [])).toThrow('No device is online.')
  })
})

describe('filterStoryIds', () => {
  const entries = [
    { id: 'atoms-button--kinds', type: 'story', tags: ['dev', 'test'] },
    { id: 'atoms-button--states', type: 'story', tags: ['dev', 'test'] },
    { id: 'atoms-button--docs', type: 'docs', tags: ['dev'] },
    { id: 'atoms-buttonlike--kinds', type: 'story', tags: ['dev'] },
    { id: 'organisms-budgetinput--page', type: 'story', tags: ['dev'] },
    { id: 'organisms-budgetinput--hidden', type: 'story', tags: ['test'] },
  ]

  it('keeps stories whose ID starts with the filter', () => {
    expect(filterStoryIds(entries, 'organisms-budgetinput')).toEqual(['organisms-budgetinput--page'])
  })

  it('takes comma-separated prefixes, in index order', () => {
    expect(filterStoryIds(entries, 'organisms-budgetinput, atoms-button--')).toEqual([
      'atoms-button--kinds',
      'atoms-button--states',
      'organisms-budgetinput--page',
    ])
  })

  it('matches every story with "all"', () => {
    expect(filterStoryIds(entries, 'all')).toEqual([
      'atoms-button--kinds',
      'atoms-button--states',
      'atoms-buttonlike--kinds',
      'organisms-budgetinput--page',
    ])
  })

  it('ignores case in the filter', () => {
    expect(filterStoryIds(entries, 'Organisms-BudgetInput')).toEqual(['organisms-budgetinput--page'])
  })

  it('matches nothing for an unknown prefix or an empty filter', () => {
    expect(filterStoryIds(entries, 'molecules-')).toEqual([])
    expect(filterStoryIds(entries, ' , ')).toEqual([])
  })
})

describe('parseThemes', () => {
  it('defaults to every theme', () => {
    expect(parseThemes(undefined)).toEqual(['light', 'dark', 'extraDark'])
  })

  it('reads a comma-separated list', () => {
    expect(parseThemes('dark, extraDark')).toEqual(['dark', 'extraDark'])
  })

  it('rejects an unknown theme', () => {
    expect(() => parseThemes('light,sepia')).toThrow('Unknown theme: sepia.')
    expect(() => parseThemes('')).toThrow('Unknown theme: (none).')
  })
})

describe('shotsFor and screenshotName', () => {
  it('takes each story in each theme', () => {
    expect(shotsFor(['a--x', 'b--y'], ['light', 'dark'])).toEqual([
      { storyId: 'a--x', theme: 'light' },
      { storyId: 'a--x', theme: 'dark' },
      { storyId: 'b--y', theme: 'light' },
      { storyId: 'b--y', theme: 'dark' },
    ])
  })

  it('names a screenshot <story>-<theme>', () => {
    expect(screenshotName('atoms-button--kinds', 'extraDark')).toBe('atoms-button--kinds-extraDark')
  })
})

describe('shotsFlow', () => {
  it('runs the open-story flow once for each shot, each optional', () => {
    const flow = shotsFlow(
      [
        { storyId: 'a--x', theme: 'light' },
        { storyId: 'b--y', theme: 'dark' },
      ],
      'open-story.yaml'
    )

    expect(flow).toBe(
      [
        'appId: com.rosewallet.app',
        'name: Gallery screenshots',
        '---',
        '- runFlow:',
        '    file: "open-story.yaml"',
        '    optional: true',
        '    env:',
        '      STORY: "a--x"',
        '      THEME: "light"',
        '- runFlow:',
        '    file: "open-story.yaml"',
        '    optional: true',
        '    env:',
        '      STORY: "b--y"',
        '      THEME: "dark"',
        '',
      ].join('\n')
    )
  })
})
