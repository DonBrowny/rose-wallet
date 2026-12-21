// The type and spacing scales. They are the same in every theme: on the design canvas one markup
// serves all three themes, so a size drawn on a screen is that size in every theme.

export interface TypeStyle {
  /** Which of the theme's font families to use. */
  font: 'display' | 'body' | 'mono'
  /** 500, or 'body' for the theme's body weight (300 in Dark, 400 in the others). */
  weight: 'body' | 500
  fontSize: number
  lineHeight: number
  letterSpacing: number
  textTransform?: 'uppercase'
}

// Sizes are the screens' sizes rounded to whole numbers. Line height and letter spacing are the
// most common values for the sizes each token covers in design-handoff/html/screens.
export const typography = {
  /** 52 to 56 drawn. Expense detail amount. */
  amountXl: { font: 'display', weight: 500, fontSize: 52, lineHeight: 52, letterSpacing: -1.56 },
  /** 44 to 48 drawn. Home meter. */
  amountLg: { font: 'display', weight: 500, fontSize: 44, lineHeight: 42, letterSpacing: -1.76 },
  /** 34 drawn. Onboarding heading, review card amount. */
  headingXl: { font: 'display', weight: 500, fontSize: 34, lineHeight: 41, letterSpacing: -0.68 },
  /** 26 to 30 drawn. Onboarding step headings. */
  headingLg: { font: 'display', weight: 500, fontSize: 28, lineHeight: 34, letterSpacing: -0.56 },
  /** 22 to 24 drawn. Screen headings, dialog titles. */
  headingMd: { font: 'display', weight: 500, fontSize: 24, lineHeight: 24, letterSpacing: -0.67 },
  /** 16, at 500. The letter on the 36 dp category tile (72-Categories-manage; DESIGN-TODO item 18). */
  letter: { font: 'display', weight: 500, fontSize: 16, lineHeight: 16, letterSpacing: 0 },
  /** 12, at 500. The letter on the 26 dp category tile in a form field (59; DESIGN-TODO item 20), and in a chip (68). */
  letterSm: { font: 'display', weight: 500, fontSize: 12, lineHeight: 12, letterSpacing: 0 },
  /** 19 to 21 drawn. Card headings, counts, amounts in cards. */
  headingSm: { font: 'display', weight: 500, fontSize: 20, lineHeight: 24, letterSpacing: 0 },
  /** 19 drawn, in the body font. The merchant on expense detail: data, not a heading. */
  titleLg: { font: 'body', weight: 500, fontSize: 19, lineHeight: 24, letterSpacing: 0 },
  /** 14.5 to 17 drawn. App bar title, row titles. */
  title: { font: 'body', weight: 500, fontSize: 15, lineHeight: 18, letterSpacing: 0 },
  /** 13.3 to 14 drawn. Text, buttons. */
  body: { font: 'body', weight: 'body', fontSize: 14, lineHeight: 17, letterSpacing: 0 },
  /** 12.5 to 13 drawn. Supporting text. */
  caption: { font: 'body', weight: 'body', fontSize: 13, lineHeight: 16, letterSpacing: 0 },
  /** 11.5 to 12 drawn. Row details. */
  meta: { font: 'body', weight: 'body', fontSize: 12, lineHeight: 15, letterSpacing: 0 },
  /** 10.5 to 11 drawn. Section labels. */
  label: {
    font: 'body',
    weight: 'body',
    fontSize: 11,
    lineHeight: 13,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  /** 11 to 12.5 drawn. Message text. */
  mono: { font: 'mono', weight: 'body', fontSize: 12, lineHeight: 17, letterSpacing: 0 },
  /** 21 drawn. The digits of the amount keypad: the body font, larger than any other body text. */
  keypad: { font: 'body', weight: 'body', fontSize: 21, lineHeight: 25, letterSpacing: 0 },
} satisfies Record<string, TypeStyle>

export type TypeToken = keyof typeof typography

// The line heights above are for a single line. Text that runs over several lines (a paragraph) is
// drawn with a line height of 1.55 times its font size: a 13 px caption is about 20 high.
export const paragraphLineHeight = 1.55

// Layout numbers taken from the markup may still be used in a component's style file.
export const spacing = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32 } as const
