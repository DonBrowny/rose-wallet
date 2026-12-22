import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/57-Categories-edit.html and 37-Import-merchants.html: the field and a square +
// 8 apart, the + on actionSecondary while the field is empty and on actionPrimary once a name is typed (37). 57 draws
// both 48 high, 37 both 44; both are built 48 high, the TextField's height (as #118 built 37's field).
const ADD_SIZE = 48
export const CATEGORY_NAME_ADD_ICON_SIZE = 18
// TextField's label and the 7 under it (57): the + lines up with the field, not the label.
const LABEL_GAP = 7

export const styles = StyleSheet.create((theme) => ({
  container: {
    gap: theme.spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.xs,
  },
  field: {
    flex: 1,
  },
  add: (primary: boolean, pressed: boolean, labelled: boolean) => {
    let backgroundColor = primary ? theme.colors.actionPrimaryBg : theme.colors.actionSecondaryBg
    if (pressed) backgroundColor = primary ? theme.colors.actionPrimaryPressed : theme.colors.actionSecondaryPressed

    return {
      width: ADD_SIZE,
      height: ADD_SIZE,
      marginTop: labelled ? theme.typography.label.lineHeight + LABEL_GAP : 0,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: primary ? theme.colors.actionPrimaryBg : theme.colors.actionSecondaryBorder,
      backgroundColor,
    }
  },
}))
