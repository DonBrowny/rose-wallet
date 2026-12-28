// Pure helpers for `pnpm device:read-image`. No device or file access here, so the specs can cover them.

/** The dev-only link that reads the image of a run (src/app/dev/read-image.tsx). */
export function readImageUrl(run: string): string {
  return `rosewallet://dev/read-image?run=${run}`
}
