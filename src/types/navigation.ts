import type { Stack, Tabs } from 'expo-router'
import type { ComponentProps } from 'react'

// Navigator option types, taken from expo-router's own layouts. From SDK 56 expo-router does not use
// @react-navigation/*, and the app does not install those packages.

type ObjectForm<T> = Exclude<NonNullable<T>, (...args: never[]) => unknown>

/** Options for a `Stack` screen, in object form. React Navigation calls this `NativeStackNavigationOptions`. */
export type StackScreenOptions = ObjectForm<ComponentProps<typeof Stack>['screenOptions']>

/** Options for a `Tabs` screen, in object form. React Navigation calls this `BottomTabNavigationOptions`. */
export type TabScreenOptions = ObjectForm<ComponentProps<typeof Tabs>['screenOptions']>

/** Props passed to `tabBarButton`. React Navigation calls this `BottomTabBarButtonProps`. */
export type TabBarButtonProps = Parameters<NonNullable<TabScreenOptions['tabBarButton']>>[0]
