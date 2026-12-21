import { useNavigation, useRouter } from 'expo-router'

/** Goes back from the screen after a change that took time, unless the user has left it meanwhile. */
export function useLeaveScreen() {
  const router = useRouter()
  const navigation = useNavigation()

  return function leave() {
    if (navigation.isFocused()) router.back()
  }
}
