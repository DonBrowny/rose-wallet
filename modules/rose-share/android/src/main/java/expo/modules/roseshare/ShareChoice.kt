package expo.modules.roseshare

/** How many images of one share Rose reads. Each copy can be 20 MB, and each has a sheet of its own. */
internal const val MAX_IMAGES = 10

/**
 * What Rose takes of one share: the first [MAX_IMAGES] that the other app gave, in its order, each null when Rose won't
 * open it, so that its own sheet says so and the others go on. A share with none is one null: one sheet says it.
 *
 * @property shared How many the other app gave: more than [taken] when Rose left some out.
 */
internal class ShareChoice<T : Any>(val taken: List<T?>, val shared: Int)

/** Without Android's classes, for the unit tests: [isAllowed] is every check of an address that SharedImage.kt makes. */
internal fun <T : Any> chooseShared(given: List<T?>, isAllowed: (T) -> Boolean): ShareChoice<T> {
  if (given.isEmpty()) return ShareChoice(listOf(null), 1)
  return ShareChoice(given.take(MAX_IMAGES).map { item -> item?.takeIf(isAllowed) }, given.size)
}
