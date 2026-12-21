import { act } from '@testing-library/react-native'

/**
 * Lets what a screen started finish: TanStack Query tells its observers on a timer, so a load that leads to
 * another takes several turns. Specs only.
 */
export async function settle(turns = 10): Promise<void> {
  for (let turn = 0; turn < turns; turn += 1) {
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  }
}
