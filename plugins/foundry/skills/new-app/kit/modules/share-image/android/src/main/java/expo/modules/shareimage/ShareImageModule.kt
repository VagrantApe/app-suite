package expo.modules.shareimage

import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

/**
 * Opens Android's share sheet for a photo the app owns (same approach as Dreamcatcher).
 *
 * Not expo-sharing: it starts the chooser *for a result*, and Android then forces the
 * chosen app into the sharing app's task. Google Chat's "send to a person" target expects its
 * own task, so it lost the image and fell back to its chat list. A plain startActivity
 * lets each app open where it wants. The URI rides in ClipData with a read grant, so the
 * permission follows it into the receiving app.
 *
 * `text`, when given, goes along as EXTRA_TEXT: messaging and mail apps use it as the
 * caption; apps that only take images ignore it.
 */
class ShareImageModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("ShareImage")

    Function("shareJpeg") { fileUri: String, title: String, text: String? ->
      val path = Uri.parse(fileUri).path ?: throw CodedException("ERR_BAD_URI", "Not a file URI.", null)
      val contentUri = FileProvider.getUriForFile(
        context,
        "${context.packageName}.SharingFileProvider", // expo-sharing's provider; covers the app's files and cache
        File(path)
      )
      val send = Intent(Intent.ACTION_SEND).apply {
        type = "image/jpeg"
        putExtra(Intent.EXTRA_STREAM, contentUri)
        if (text != null) putExtra(Intent.EXTRA_TEXT, text)
        clipData = ClipData.newRawUri(title, contentUri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val chooser = Intent.createChooser(send, title).apply {
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val activity = appContext.currentActivity
      if (activity != null) {
        activity.startActivity(chooser)
      } else {
        context.startActivity(chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
    }
  }
}
