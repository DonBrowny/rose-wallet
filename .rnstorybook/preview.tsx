import { ThemeSwitch } from '@/gallery/theme-switch'
import type { Preview } from '@storybook/react-native'

const preview: Preview = {
  decorators: [
    (Story, context) => (
      <ThemeSwitch storyId={context.id}>
        <Story />
      </ThemeSwitch>
    ),
  ],
}

export default preview
