import type { Meta, StoryObj } from '@storybook/react-native'
import { HomeSkeleton } from './home-skeleton'

const meta = {
  title: 'Organisms/HomeSkeleton',
  component: HomeSkeleton,
} satisfies Meta<typeof HomeSkeleton>

export default meta

export const Playground: StoryObj<typeof meta> = {}
