import { Share } from 'react-native';

import { shareJpeg } from '../../modules/share-image';

/**
 * Opens the phone's share sheet (Messages, Google Chat, mail…) for a local JPEG
 * the app owns, with an optional caption.
 *
 * Android goes through the local `share-image` module, not expo-sharing:
 * expo-sharing starts the chooser for a result, which forces the target into
 * this app's task and breaks Google Chat's send-to-a-person target (the image
 * is lost). Keep `expo-sharing` installed: the module uses its FileProvider.
 * iOS uses React Native's `Share`, which takes the file URL and caption together.
 */
export async function sharePhoto(fileUri: string, title: string, caption?: string): Promise<void> {
  if (process.env.EXPO_OS === 'android' && shareJpeg(fileUri, title, caption)) return;
  await Share.share(process.env.EXPO_OS === 'ios' ? { url: fileUri, message: caption } : { title, message: caption ?? title });
}
