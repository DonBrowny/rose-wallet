package expo.modules.roseshare

import org.junit.Assert.assertEquals
import org.junit.Test

class ShareChoiceTest {
  private val isGood = { address: String -> address.startsWith("content://") }

  @Test
  fun keepsTheOrderTheOtherAppGave() {
    val choice = chooseShared(listOf("content://c", "content://a", "content://b"), isGood)

    assertEquals(listOf("content://c", "content://a", "content://b"), choice.taken)
    assertEquals(3, choice.shared)
  }

  @Test
  fun takesTheFirstTenOfMoreAndCountsThemAll() {
    val given = (1..14).map { "content://$it" }

    val choice = chooseShared(given, isGood)

    assertEquals(given.take(10), choice.taken)
    assertEquals(14, choice.shared)
  }

  @Test
  fun takesTenOfTenWithoutLeavingAnyOut() {
    val given = (1..10).map { "content://$it" }

    assertEquals(ShareChoiceView(given, 10), view(chooseShared(given, isGood)))
  }

  @Test
  fun aBadAddressAmongGoodOnesKeepsItsPlaceAndOpensNothing() {
    val choice = chooseShared(listOf("content://a", "file:///data/data/rose/secret", null, "content://b"), isGood)

    assertEquals(listOf("content://a", null, null, "content://b"), choice.taken)
    assertEquals(4, choice.shared)
  }

  @Test
  fun aBadAddressAfterTheTenthIsNotEvenLookedAt() {
    val looked = mutableListOf<String>()
    val given = (1..10).map { "content://$it" } + "file:///eleventh"

    chooseShared(given) { address -> looked.add(address); isGood(address) }

    assertEquals((1..10).map { "content://$it" }, looked)
  }

  @Test
  fun aShareWithNoImageIsOneThatCanNotBeOpened() {
    val choice = chooseShared(emptyList<String>(), isGood)

    assertEquals(listOf(null), choice.taken)
    assertEquals(1, choice.shared)
  }

  @Test
  fun oneImageIsOneOfOne() {
    assertEquals(ShareChoiceView(listOf("content://a"), 1), view(chooseShared(listOf("content://a"), isGood)))
  }

  private data class ShareChoiceView(val taken: List<String?>, val shared: Int)

  private fun view(choice: ShareChoice<String>) = ShareChoiceView(choice.taken, choice.shared)
}
