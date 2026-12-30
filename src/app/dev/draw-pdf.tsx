import { Redirect } from 'expo-router'

// Dev only, like the gallery route: see read-image.tsx.
const DrawPdfScreen: typeof import('@/dev/draw-pdf-screen').DrawPdfScreen | null = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/dev/draw-pdf-screen').DrawPdfScreen
  : null

// `rosewallet://dev/draw-pdf` opens a PDF that is picked there, and draws its pages (.maestro/screens/draw-pdf.yaml).
export default function DrawPdfRoute() {
  return DrawPdfScreen ? <DrawPdfScreen /> : <Redirect href='/' />
}
