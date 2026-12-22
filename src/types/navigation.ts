import type { Stack } from 'expo-router'
import type { ComponentProps } from 'react'

// Navigator option types, taken from expo-router's own layouts. From SDK 56 expo-router does not use
// @react-navigation/*, and the app does not install those packages.

type ObjectForm<T> = Exclude<NonNullable<T>, (...args: never[]) => unknown>

/** Options for a `Stack` screen, in object form. React Navigation calls this `NativeStackNavigationOptions`. */
export type StackScreenOptions = ObjectForm<ComponentProps<typeof Stack>['screenOptions']>
