import type { TextFieldProps } from '@/ui/atoms/text-field/text-field'

export const NAME_MAX_LENGTH = 40

/** The field that says what a typed expense was, on New expense and on Edit. */
export const NAME_FIELD = {
  label: 'What was it?',
  placeholder: 'Optional, e.g. Auto to office',
  autoCapitalize: 'sentences',
  returnKeyType: 'done',
  maxLength: NAME_MAX_LENGTH,
} as const satisfies TextFieldProps
