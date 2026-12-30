package expo.modules.rosesealedfiles

import android.net.Uri
import android.system.ErrnoException
import android.system.Os
import android.system.OsConstants
import android.util.Base64
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/**
 * Encrypts files in pieces and opens them again (SealedFormat.kt), so that one of 50 MB passes neither through
 * JavaScript nor through memory as a whole. The key comes with each call, and is kept nowhere here.
 */
class RoseSealedFilesModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("RoseSealedFiles")

    AsyncFunction("sealFile") Coroutine { from: String, to: String, key: ByteArray ->
      orReject(null) {
        val plain = fileOf(from)
        sealInto(fileOf(to), plain.length(), key) { plain.inputStream() }
      }
    }

    AsyncFunction("sealBytes") Coroutine { bytes: ByteArray, to: String, key: ByteArray ->
      orReject(null) { sealInto(fileOf(to), bytes.size.toLong(), key) { bytes.inputStream() } }
    }

    AsyncFunction("openToFile") Coroutine { from: String, to: String, key: ByteArray ->
      orReject(from) { unsealInto(fileOf(to), fileOf(from), key) }
    }

    // Base64, for the address of an image: made here, because JavaScript is slow at it.
    AsyncFunction("openInMemory") Coroutine { from: String, key: ByteArray ->
      orReject(from) { Base64.encodeToString(unsealed(fileOf(from), key), Base64.NO_WRAP) }
    }

    // Those that are not there. One that Android can't look at just now is not among them.
    AsyncFunction("missing") Coroutine { paths: List<String> ->
      withContext(Dispatchers.IO) { paths.filter { isMissing(fileOf(it)) } }
    }
  }
}

/** A path, or the file:// address that expo-file-system gives. */
private fun fileOf(path: String): File = File(if (path.startsWith("file:")) Uri.parse(path).path ?: "" else path)

/** File.exists() says no for every failure, and a FileNotFoundException comes with too many open files too. */
private fun isMissing(file: File): Boolean =
  try {
    Os.lstat(file.path)
    false
  } catch (e: ErrnoException) {
    e.errno == OsConstants.ENOENT
  }

/**
 * Everything or a named error, also when the memory is not there. LOST: `sealed` is gone or can never be opened. The
 * message has only the kind of error: Android's own can have a file's name in it, and that can be a shop's.
 */
private suspend fun <T> orReject(sealed: String?, work: () -> T): T = withContext(Dispatchers.IO) {
  try {
    work()
  } catch (e: CancellationException) {
    throw e
  } catch (e: Throwable) {
    val code = when {
      e is NotWrittenException -> "NO_SPACE"
      e is UnreadableException || (sealed != null && isMissing(fileOf(sealed))) -> "LOST"
      else -> "FAILED"
    }
    throw CodedException(code, "${e.javaClass.simpleName} ${e.cause?.javaClass?.simpleName ?: ""}".trim(), null)
  }
}
