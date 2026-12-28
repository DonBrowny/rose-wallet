import * as fs from 'fs'
import * as path from 'path'
import { IMAGE_COPIES_FOLDER, noBackupDirectory } from './screenshot-folders'

jest.mock('expo-file-system', () => ({
  Paths: { document: { uri: 'file:///data/user/0/com.rosewallet.app/files/' } },
  Directory: function (this: { uri: string }, address: string) {
    this.uri = address
  },
}))

it('is the folder that Android leaves out of every backup', () => {
  expect(noBackupDirectory().uri).toBe('file:///data/user/0/com.rosewallet.app/no_backup')
})

it('has the name the native module gives the folder of its copies', () => {
  const module = 'modules/rose-text-reader/android/src/main/java/expo/modules/rosetextreader/RoseTextReaderModule.kt'
  const kotlin = fs.readFileSync(path.join(__dirname, '../../..', module), 'utf8')
  expect(kotlin).toContain(`COPIES_FOLDER = "${IMAGE_COPIES_FOLDER}"`)
  expect(kotlin).toContain('File(context.noBackupFilesDir, COPIES_FOLDER)')
})
