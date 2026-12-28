import { readFileSync } from 'fs'
import { frontPackage, recentsOfRose, shareCommand } from './share-image'

const MODULE = 'modules/rose-share/android/src/main/java/expo/modules/roseshare'

it('shares as an app does: one image, by its address, with the right to read it', () => {
  const command = shareCommand('content://media/external/images/media/47')

  expect(command).toMatch(/^am start -a android\.intent\.action\.SEND -t image\/png /)
  expect(command).toMatch(/--eu android\.intent\.extra\.STREAM '?content:\/\/media\/external\/images\/media\/47'? /)
  expect(command).toContain('--grant-read-uri-permission')
  expect(command).toMatch(/-n com\.rosewallet\.app\/expo\.modules\.roseshare\.ShareActivity$/)
})

it('reads the app in front', () => {
  const dump =
    '  * Hist\n    topResumedActivity=ActivityRecord{ed6f973 u0 com.android.settings/.homepage.SettingsHomepageActivity t2660}\n'

  expect(frontPackage(dump)).toBe('com.android.settings')
  expect(frontPackage('')).toBe('none')
})

it('counts Rose in what Recents shows, not in what Android keeps', () => {
  const dump = [
    '  * Recent #0: Task{16e6c0f #2672 type=standard I=com.rosewallet.app/expo.modules.roseshare.ShareActivity}',
    '  * Recent #1: Task{9e2bc8d #2669 type=standard A=10416:com.rosewallet.app}',
    '  * RecentTaskInfo #0: ',
    '    topActivity={com.android.settings/com.android.settings.homepage.SettingsHomepageActivity}',
    '  * RecentTaskInfo #1: ',
    '    baseActivity={com.rosewallet.app/com.rosewallet.app.MainActivity}',
    '    topActivity={com.rosewallet.app/com.rosewallet.app.MainActivity}',
  ].join('\n')

  expect(recentsOfRose(dump)).toBe(1)
  expect(recentsOfRose(dump.split('\n').slice(0, 4).join('\n'))).toBe(0)
})

it('looks for the copies where the app keeps them', () => {
  expect(readFileSync(`${MODULE}/SharedImage.kt`, 'utf8')).toContain('const val FOLDER = "shared-images"')
})
