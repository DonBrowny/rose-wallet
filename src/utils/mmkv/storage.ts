import { createMMKV } from 'react-native-mmkv'

// Singleton MMKV instance (default ID: 'mmkv.default')
export const storage = createMMKV()
