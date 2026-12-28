// After .maestro/screens/settings-reset.yaml, run after history-export-seeded.yaml (#111): Reset deleted the CSV the
// export left in the app's cache, so no copy of the data stays on the phone.
//   pnpm test:screens history-export-seeded
//   pnpm test:screens settings-reset
//   pnpm device:data check exports-removed
import { expectEqual, type Check } from '../check-runner'
import { EXPORTS_FOLDER } from './csv-export'

export const exportsRemoved: Check = {
  name: 'exports-removed',
  description: 'After an export and then Reset: no exported CSV is left in the cache.',
  setup: 'run history-export-seeded.yaml, then settings-reset.yaml',
  files: [EXPORTS_FOLDER],
  run: (_, files) => [expectEqual('no exported file', Object.keys(files), [])],
}
