import type { StorybookConfig } from '@storybook/react-native'

const main: StorybookConfig = {
  // A story sits next to its component: `name.stories.tsx`. src/ui holds the redesign's components.
  stories: ['../src/components/**/*.stories.tsx', '../src/ui/**/*.stories.tsx'],
  features: {
    // The theme switch paints the canvas with the background of the active theme.
    ondeviceBackgrounds: false,
  },
}

export default main
