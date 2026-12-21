import { AboutView } from '@/ui/organisms/about-view/about-view'
import Constants from 'expo-constants'
import { useRouter } from 'expo-router'

export function AboutScreen() {
  const router = useRouter()

  return (
    <AboutView
      version={Constants.expoConfig?.version ?? ''}
      onBack={() => router.back()}
    />
  )
}
