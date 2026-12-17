import { StyleSheet } from 'react-native-unistyles'

// The boards and the Home screen draw the FAB at 60 × 60.
export const FAB_SIZE = 60

export const FAB_ICON_SIZE = 24

export const styles = StyleSheet.create((theme) => ({
  container: (pressed: boolean) => {
    const backgroundColor = pressed ? theme.colors.actionPrimaryPressed : theme.colors.actionPrimaryBg

    return {
      width: FAB_SIZE,
      height: FAB_SIZE,
      borderRadius: theme.radius.fab,
      borderWidth: 1,
      borderColor: backgroundColor,
      backgroundColor,
      alignItems: 'center',
      justifyContent: 'center',
      ...theme.elevation.fab,
    }
  },
}))
