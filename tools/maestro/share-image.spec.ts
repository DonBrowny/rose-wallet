import { readFileSync } from 'fs'
import { inflateSync } from 'zlib'
import {
  frontPackage,
  isSeenBehind,
  ownFileUri,
  placedName,
  pngWithoutTop,
  recentsOfRose,
  shareCommand,
  shareWithoutRightCommand,
  tapCommand,
} from './share-image'

const MODULE = 'modules/rose-share/android/src/main/java/expo/modules/roseshare'

it('shares as an app does: one image, by its address, with the right to read it', () => {
  const command = shareCommand('content://media/external/images/media/47')

  expect(command).toMatch(/^am start -a android\.intent\.action\.SEND -t image\/png /)
  expect(command).toMatch(/--eu android\.intent\.extra\.STREAM '?content:\/\/media\/external\/images\/media\/47'? /)
  expect(command).toContain('--grant-read-uri-permission')
  expect(command).toMatch(/-n com\.rosewallet\.app\/expo\.modules\.roseshare\.ShareActivity$/)
})

it('names several files for their place, so the Files app lists them in their order, the same one twice too', () => {
  expect(placedName('rose-test-bhim-person.png', 0)).toBe('01-rose-test-bhim-person.png')
  expect(placedName('rose-test-bhim-person.png', 10)).toBe('11-rose-test-bhim-person.png')
  expect(placedName('rose-test-turned.jpg', 1, true)).toBe('02-rose-test-turned')
})

it('shares an image as a file of no known type', () => {
  const uri = 'content://media/external/images/media/47'

  expect(shareCommand(uri, { isUntyped: true })).toBe(
    shareCommand(uri).replace('-t image/png', '-t application/octet-stream')
  )
})

it('puts a text beside the image, whatever is in it', () => {
  const command = shareCommand('content://media/external/images/media/47', { text: "Get up to ₹300, it's on us" })

  expect(command).toContain(`--es android.intent.extra.TEXT 'Get up to ₹300, it'\\''s on us' `)
  expect(shareCommand('content://media/external/images/media/47')).not.toContain('extra.TEXT')
})

it('names an image as a sender without a right to it would, one of Rose in each form Android understands', () => {
  const provider = 'com.rosewallet.app.FileSystemFileProvider/cached_expo_files/'

  expect(ownFileUri('plain')).toContain(`content://${provider}`)
  expect(ownFileUri('user')).toContain(`content://0@${provider}`)
  expect(ownFileUri('encoded-user')).toContain(`content://0%40${provider}`)
  const command = shareWithoutRightCommand('content://mms/part/7')
  expect(command).toMatch(/--eu android\.intent\.extra\.STREAM '?content:\/\/mms\/part\/7'? /)
  expect(command).not.toContain('--grant-read-uri-permission')
})

it('taps at a part of the screen, as it is now', () => {
  expect(tapCommand('75%,90%', 'Physical size: 1080x2424\n')).toBe('input tap 810 2182')
  expect(tapCommand('50%,10%', 'Physical size: 1080x2424\nOverride size: 720x1600\n')).toBe('input tap 360 160')
  expect(() => tapCommand('Add', 'Physical size: 1080x2424')).toThrow('No place to tap at "Add".')
})

it('reads the app in front', () => {
  const dump =
    '  * Hist\n    topResumedActivity=ActivityRecord{ed6f973 u0 com.android.settings/.homepage.SettingsHomepageActivity t2660}\n'

  expect(frontPackage(dump)).toBe('com.android.settings')
  expect(frontPackage('')).toBe('none')
})

it('finds Rose in what Recents shows, not in what Android keeps', () => {
  const dump = [
    '  * Recent #0: Task{16e6c0f #2672 type=standard I=com.rosewallet.app/expo.modules.roseshare.ShareActivity}',
    '  * Recent #1: Task{9e2bc8d #2669 type=standard A=10416:com.rosewallet.app}',
    '  * RecentTaskInfo #0: ',
    '    topActivity={com.android.settings/com.android.settings.homepage.SettingsHomepageActivity}',
    '  * RecentTaskInfo #1: ',
    '    baseActivity={com.rosewallet.app/com.rosewallet.app.MainActivity}',
    '    topActivity={com.rosewallet.app/com.rosewallet.app.MainActivity}',
  ].join('\n')

  expect(recentsOfRose(dump)).toEqual(['MainActivity'])
  const shareTask = '    topActivity={com.rosewallet.app/expo.modules.roseshare.ShareActivity}'
  expect(recentsOfRose(`${dump}\n  * RecentTaskInfo #2: \n${shareTask}`)).toEqual(['MainActivity', 'ShareActivity'])
  expect(recentsOfRose(dump.split('\n').slice(0, 4).join('\n'))).toEqual([])
})

it('looks for the copies where the app keeps them', () => {
  const kotlin = readFileSync(`${MODULE}/SharedImage.kt`, 'utf8')

  expect(kotlin).toContain('const val FOLDER = "shared-images"')
  expect(kotlin).toContain('File(context.noBackupFilesDir, FOLDER)')
})

describe('isSeenBehind', () => {
  const WIDTH = 60
  const HEIGHT = 100
  /** A picture as `screencap` gives it, grey by grey. */
  function picture(grey: (x: number, y: number) => number): Buffer {
    const raw = Buffer.alloc(16 + WIDTH * HEIGHT * 4, 255)
    raw.writeUInt32LE(WIDTH, 0)
    raw.writeUInt32LE(HEIGHT, 4)
    for (let y = 0; y < HEIGHT; y += 1)
      for (let x = 0; x < WIDTH; x += 1) raw.fill(grey(x, y), 16 + (y * WIDTH + x) * 4, 16 + (y * WIDTH + x) * 4 + 3)
    return raw
  }
  const app = (x: number, y: number) => ((x * 7 + y * 13) % 200) + 20

  it('sees the app behind a scrim, and a sheet under it', () => {
    const behindScrim = picture((x, y) => (y > 60 ? 255 : Math.round(app(x, y) * 0.28)))

    expect(isSeenBehind(picture(app), behindScrim)).toBe(true)
  })

  it('does not see it behind a ground, or when another app is there', () => {
    expect(
      isSeenBehind(
        picture(app),
        picture(() => 240)
      )
    ).toBe(false)
    expect(
      isSeenBehind(
        picture(app),
        picture((x, y) => (x * 11 + y * 3) % 200)
      )
    ).toBe(false)
  })
})

it('takes the status bar off a picture of the screen', () => {
  const pixel = (value: number) => [value, value + 1, value + 2, 255]
  const size = Buffer.alloc(16)
  size.writeUInt32LE(2, 0)
  size.writeUInt32LE(3, 4)
  // Three rows of two pixels.
  const raw = Buffer.concat([size, Buffer.from([10, 20, 30, 40, 50, 60].flatMap(pixel))])

  const png = pngWithoutTop(raw, 1)
  expect(png.toString('latin1', 1, 4)).toBe('PNG')
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([2, 2])
  const at = png.indexOf('IDAT')
  const rows = inflateSync(png.subarray(at + 4, at + 4 + png.readUInt32BE(at - 4)))
  // Each row after its filter.
  expect([...rows]).toEqual([0, ...[30, 40].flatMap(pixel), 0, ...[50, 60].flatMap(pixel)])
})
