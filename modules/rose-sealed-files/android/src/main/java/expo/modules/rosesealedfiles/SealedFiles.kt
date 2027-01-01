package expo.modules.rosesealedfiles

import java.io.File
import java.io.FileOutputStream
import java.io.InputStream

// Whole files, sealed and opened. No Android class here, so the unit tests need no device.

/**
 * Makes a file, all of it or none: it is gone again when `write` throws. There must be nothing at its place yet.
 * `isLasting`: it is on the storage itself when this returns, and not only in Android's memory, so that a row that is
 * written after it never points at a file that a dead battery took.
 */
private fun <T> making(file: File, isLasting: Boolean, write: (FileOutputStream) -> T): T {
  file.parentFile?.mkdirs()
  check(writing { file.createNewFile() }) { "There is a file already" }
  try {
    return writing { FileOutputStream(file) }.use { output ->
      write(output).also { if (isLasting) writing { output.fd.sync() } }
    }
  } catch (e: Throwable) {
    file.delete()
    throw e
  }
}

internal fun sealInto(sealed: File, length: Long, key: ByteArray, open: () -> InputStream) {
  making(sealed, isLasting = true) { output -> open().use { seal(it, length, output, key) } }
}

/** As a plain file: only for one that somebody else has to read, and that is deleted soon. */
internal fun unsealInto(plain: File, sealed: File, key: ByteArray) {
  making(plain, isLasting = false) { output ->
    sealed.inputStream().use { input ->
      unseal(input, sealed.length(), key) { bytes, count -> writing { output.write(bytes, 0, count) } }
    }
  }
}

/** In memory. Only for one that is small: all of it is there at once. */
internal fun unsealed(sealed: File, key: ByteArray): ByteArray {
  var plain = ByteArray(0)
  var length = 0
  sealed.inputStream().use { input ->
    unseal(input, sealed.length(), key, start = { plain = ByteArray(Math.toIntExact(it)) }) { bytes, count ->
      bytes.copyInto(plain, length, 0, count)
      length += count
    }
  }
  return plain
}
