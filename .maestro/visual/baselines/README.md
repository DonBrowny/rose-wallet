# Baselines

Reference screenshots for the flows in `.maestro/visual`, one per story and theme: `<storyId>-<theme>.png`,
cropped to the story. Record them on the reference emulator (Pixel_9 AVD, 420 dpi, font scale 1.0) with
`pnpm test:visual:update <flow>`, look at each one, and commit them with the change that made them.
A flow whose baseline is missing fails.
