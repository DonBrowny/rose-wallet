package expo.modules.rosecamera

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/**
 * Copies a file and then looks at it. Either all of it or a RefusedException, and then `file` is gone. One file is looked
 * at at a time (`oneAtATime`), because an image takes memory. The copies don't wait for each other: a cloud app can take
 * for ever to give a file, and that would hold up every other one.
 */
internal suspend fun <K> takeIn(
  file: File,
  oneAtATime: CoroutineDispatcher,
  copy: () -> Long,
  look: () -> K
): Pair<K, Long> =
  try {
    val size = withContext(Dispatchers.IO) { copy() }
    withContext(oneAtATime) { look() } to size
  } catch (e: Throwable) {
    file.delete()
    throw if (e is RefusedException || e is CancellationException) e else RefusedException(Refusal.UNREADABLE, e)
  }
