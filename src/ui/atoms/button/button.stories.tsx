import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import { Surface } from '@/ui/atoms/surface/surface'
import type { Meta, StoryObj } from '@storybook/react-native'
import { ArrowLeft, Pencil, Plus, TriangleAlert, Undo2 } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Button } from './button'
import type { ButtonKind, ButtonSize } from './button.styles'

const kinds: ButtonKind[] = ['primary', 'secondary', 'ghost', 'featured', 'warning', 'danger', 'destructive']
const sizes: ButtonSize[] = ['md', 'sm']

// A label for each kind, as the screens use it.
const sampleLabel: Record<ButtonKind, string> = {
  primary: 'Save expense',
  secondary: 'Recategorise',
  ghost: 'See all 34',
  featured: 'Set a budget',
  warning: 'Slow down',
  danger: 'Delete',
  destructive: 'Reset everything',
}

const meta = {
  title: 'Atoms/Button',
  component: Button,
  args: {
    label: 'Save expense',
    kind: 'primary',
    size: 'md',
    fullWidth: false,
    disabled: false,
    showPressed: false,
  },
  argTypes: {
    kind: { control: 'select', options: kinds },
    size: { control: 'select', options: sizes },
    // A component cannot be picked in the controls panel; the Icon story shows icons.
    icon: { control: false },
  },
} satisfies Meta<typeof Button>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. Tap the button to count presses. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [presses, setPresses] = useState(0)

    return (
      <Button
        {...args}
        label={presses ? `${args.label} · ${presses}` : args.label}
        onPress={() => setPresses((count) => count + 1)}
      />
    )
  },
}

/** Every kind at rest. */
export const Kinds: Story = {
  render: () => (
    <StoryScroll>
      {kinds.map((kind) => (
        <StorySection
          key={kind}
          title={kind}
        >
          <Button
            kind={kind}
            label={sampleLabel[kind]}
          />
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** Default, pressed and disabled side by side, for every kind. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      {kinds.map((kind) => (
        <StorySection
          key={kind}
          title={`${kind} · default, pressed, disabled`}
        >
          <StoryRow>
            <Button
              kind={kind}
              label={sampleLabel[kind]}
            />
            <Button
              kind={kind}
              label={sampleLabel[kind]}
              showPressed
            />
            <Button
              kind={kind}
              label={sampleLabel[kind]}
              disabled
            />
          </StoryRow>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** md is 48 high with a 14 px label; sm is 40 high with a 13 px label. Both take a 44 dp touch. */
export const Sizes: Story = {
  render: () => (
    <StoryScroll>
      {sizes.map((size) => (
        <StorySection
          key={size}
          title={size}
        >
          <StoryRow>
            {kinds.map((kind) => (
              <Button
                key={kind}
                kind={kind}
                size={size}
                label={sampleLabel[kind]}
              />
            ))}
          </StoryRow>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** A leading icon takes the label's colour, in every kind and state. */
export const WithIcon: Story = {
  render: () => (
    <StoryScroll>
      {kinds.map((kind) => (
        <StorySection
          key={kind}
          title={`${kind} · md, sm, pressed, disabled`}
        >
          <StoryRow>
            <Button
              kind={kind}
              icon={Plus}
              label='New template'
            />
            <Button
              kind={kind}
              size='sm'
              icon={Undo2}
              label='Undo import'
            />
            <Button
              kind={kind}
              icon={TriangleAlert}
              label='Pressed'
              showPressed
            />
            <Button
              kind={kind}
              icon={Pencil}
              label='Disabled'
              disabled
            />
          </StoryRow>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** Only the icon, with the label read by TalkBack: onboarding's Back beside Continue (02, 03). */
export const IconOnly: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='secondary · rest, pressed, disabled'>
        <StoryRow>
          <Button
            kind='secondary'
            icon={ArrowLeft}
            label='Back'
            iconOnly
          />
          <Button
            kind='secondary'
            icon={ArrowLeft}
            label='Back'
            iconOnly
            showPressed
          />
          <Button
            kind='secondary'
            icon={ArrowLeft}
            label='Back'
            iconOnly
            disabled
          />
        </StoryRow>
      </StorySection>
    </StoryScroll>
  ),
}

/** fullWidth stretches across the parent. */
export const FullWidth: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='primary, with icon'>
        <Button
          fullWidth
          icon={Plus}
          label='New template'
        />
      </StorySection>
      <StorySection title='secondary, disabled'>
        <Button
          fullWidth
          kind='secondary'
          label='Recategorise'
          disabled
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** The buttons as the screens use them: a dialog footer, a card's actions, a confirm dialog. */
export const OnScreens: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='30 Import password · secondary and primary'>
        <View style={storyStyles.pair}>
          <Button
            kind='secondary'
            label='Cancel'
            style={storyStyles.grow}
          />
          <Button
            label='Open'
            style={storyStyles.grow}
          />
        </View>
      </StorySection>
      <StorySection title='52 Past imports · sm secondary with icon'>
        <Surface style={storyStyles.card}>
          <Button
            kind='secondary'
            size='sm'
            icon={Undo2}
            label='Undo import'
            fullWidth
          />
        </Surface>
      </StorySection>
      <StorySection title='49 Statement templates · sm secondary and danger'>
        <Surface style={storyStyles.card}>
          <View style={storyStyles.smallPair}>
            <Button
              kind='secondary'
              size='sm'
              label='Edit'
              style={storyStyles.grow}
            />
            <Button
              kind='danger'
              size='sm'
              label='Delete'
              style={storyStyles.grow}
            />
          </View>
        </Surface>
      </StorySection>
      <StorySection title='56 Settings reset · secondary and destructive'>
        <View style={storyStyles.pair}>
          <Button
            kind='secondary'
            label='Cancel'
            style={storyStyles.grow}
          />
          <Button
            kind='destructive'
            label='Reset'
            style={storyStyles.grow}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  pair: {
    flexDirection: 'row',
    gap: 10,
  },
  smallPair: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  grow: {
    flex: 1,
  },
  card: {
    padding: 14,
  },
}))
