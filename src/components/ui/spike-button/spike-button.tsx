import { Pressable, Text } from 'react-native'
import { SpikeButtonVariant, styles } from './spike-button.styles'

export interface SpikeButtonProps {
  label: string
  variant?: SpikeButtonVariant
  disabled?: boolean
  onPress?: () => void
}

// Throwaway component for the gallery spike (#86). It reads theme tokens only through its stylesheet,
// so a theme switch must repaint it without a re-render. Delete it when the first real component has a story.
export function SpikeButton({ label, variant = 'filled', disabled = false, onPress }: SpikeButtonProps) {
  return (
    <Pressable
      accessibilityRole='button'
      disabled={disabled}
      onPress={onPress}
      style={styles.container(variant, disabled)}
    >
      <Text style={styles.label(variant)}>{label}</Text>
    </Pressable>
  )
}
