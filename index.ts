import 'expo-router/entry'
import { AppRegistry } from 'react-native'
import './src/unistyles'

// The second React root: the sheet over an app that shared a screenshot with Rose (modules/rose-share, which starts it
// by this name). Loaded when it is first shown. What paints Rose's own window is in src/app/_layout.tsx: here it would
// also run when a share starts Rose, and give the sheet's see-through window a ground.
// eslint-disable-next-line @typescript-eslint/no-require-imports
AppRegistry.registerComponent('RoseShare', () => require('./src/screens/share-screen/share-root').ShareRoot)
