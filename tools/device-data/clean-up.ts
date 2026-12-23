// Undoing what a run did to the device or the Mac, on every way out: the work ends, it throws, an error nobody
// catches, or a signal such as Ctrl-C.
import { constants } from 'os'

/**
 * Does the work, then the clean-up, once. The clean-up cannot wait for anything: on some ways out the process ends
 * right after it. stopOnSignals() is what makes a signal one of those ways.
 */
export async function cleaningUp<T>(cleanUp: () => void, work: () => Promise<T>): Promise<T> {
  const onExit = () => {
    try {
      cleanUp()
    } catch (error) {
      // The other clean-ups still have their turn.
      console.error((error as Error).message)
      process.exitCode ||= 1
    }
  }
  process.on('exit', onExit)
  try {
    return await work()
  } finally {
    process.removeListener('exit', onExit)
    cleanUp()
  }
}

/** Ends the process on a signal with process.exit, which runs the clean-ups. By itself Node ends without them. */
export function stopOnSignals(): void {
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
    process.on(signal, () => process.exit(128 + constants.signals[signal]))
  }
}
